import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { AuthService as BetterAuthService } from '@thallesp/nestjs-better-auth';
import { APIError } from 'better-auth/api';
import { getDrizzleToken } from '@nestjs/drizzle';
import { PgDialect } from 'drizzle-orm/pg-core';
import { appAccess } from '@dafne/backend-database-auth';
import { AuthService, verificationRequest } from './auth.service.js';

describe('AuthService', () => {
  const api = { createUser: vi.fn(), sendVerificationEmail: vi.fn(), adminUpdateUser: vi.fn(), removeUser: vi.fn(), banUser: vi.fn(), unbanUser: vi.fn() };
  const internalAdapter = { updateUserByEmail: vi.fn(), findUserByEmail: vi.fn(), updateUser: vi.fn() };
  const instance = { $context: Promise.resolve({ internalAdapter }) };
  let env: Record<string, string>;
  // db.delete(table).where(condition)[.returning()]
  const deleteQuery = { where: vi.fn(), returning: vi.fn() };
  const db = { delete: vi.fn(), transaction: vi.fn() };
  // The transaction of setApps: tx.delete(appAccess).where(…), tx.insert(appAccess).values(…).
  const tx = { delete: vi.fn(), insert: vi.fn() };
  const txDelete = { where: vi.fn() };
  const txInsert = { values: vi.fn() };

  async function createService() {
    const module = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: BetterAuthService, useValue: { api, instance } },
        { provide: ConfigService, useValue: { get: (key: string) => env[key] } },
        { provide: getDrizzleToken(), useValue: db },
      ],
    }).compile();
    return module.get(AuthService);
  }

  beforeEach(() => {
    vi.resetAllMocks();
    env = { ADMIN_EMAIL: 'admin@example.com', ADMIN_PASSWORD: 'Str0ng!pass' };
    db.delete.mockReturnValue(deleteQuery);
    deleteQuery.where.mockReturnValue(deleteQuery);
    db.transaction.mockImplementation((run: (t: typeof tx) => Promise<unknown>) => run(tx));
    tx.delete.mockReturnValue(txDelete);
    tx.insert.mockReturnValue(txInsert);
  });

  describe('two-factor', () => {
    const headers = new Headers({ cookie: 'session=1' });
    const sql = (condition: unknown) => new PgDialect().sqlToQuery(condition as never);

    it("sets a user's 2FA as the request's admin, channels as stored", async () => {
      const service = await createService();

      await service.setTwoFactor('u1', { enabled: true, channels: ['passkey', 'email'], trustDevice: true }, headers);

      expect(api.adminUpdateUser).toHaveBeenCalledWith({
        body: {
          userId: 'u1',
          data: { twoFactorEnabled: true, twoFactorChannels: 'email,passkey', twoFactorTrustDevice: true },
        },
        headers,
      });
      // Trust stays on: the trusted devices are kept.
      expect(db.delete).not.toHaveBeenCalled();
    });

    it('forgets the trusted devices when trust or 2FA goes off', async () => {
      const service = await createService();

      await service.setTwoFactor('u1', { enabled: true, channels: ['email'], trustDevice: false }, headers);
      await service.setTwoFactor('u1', { enabled: false, channels: ['email'], trustDevice: true }, headers);

      expect(db.delete).toHaveBeenCalledTimes(2);
      const { sql: text, params } = sql(deleteQuery.where.mock.calls[0][0]);
      expect(text).toContain('"identifier" like');
      expect(params).toEqual(['u1', 'trust-device-%']);
    });

    it("removes one of the user's passkeys", async () => {
      const service = await createService();
      deleteQuery.returning.mockResolvedValueOnce([{ id: 'p1' }]).mockResolvedValueOnce([]);

      await expect(service.removePasskey('u1', 'p1')).resolves.toBe(true);
      await expect(service.removePasskey('u1', 'p2')).resolves.toBe(false);
      expect(sql(deleteQuery.where.mock.calls[0][0]).params).toEqual(['p1', 'u1']);
    });
  });

  it("updates a user's names and role as the request's admin", async () => {
    const service = await createService();
    const headers = new Headers({ cookie: 'session=1' });

    await service.updateUser('u1', { firstname: 'Ada', lastname: 'Lovelace', role: 'salesrep' }, headers);

    expect(api.adminUpdateUser).toHaveBeenCalledWith({
      body: {
        userId: 'u1',
        data: { firstname: 'Ada', lastname: 'Lovelace', name: 'Ada Lovelace', role: 'salesrep' },
      },
      headers,
    });
  });

  it("removes a user as the request's admin", async () => {
    const service = await createService();
    const headers = new Headers({ cookie: 'session=1' });

    await service.removeUser('u1', headers);

    expect(api.removeUser).toHaveBeenCalledWith({ body: { userId: 'u1' }, headers });
  });

  it("bans and unbans a user as the request's admin", async () => {
    const service = await createService();
    const headers = new Headers({ cookie: 'session=1' });

    await service.banUser('u1', 'Left the company', headers);
    await service.banUser('u2', null, headers);
    await service.unbanUser('u1', headers);

    expect(api.banUser).toHaveBeenNthCalledWith(1, { body: { userId: 'u1', banReason: 'Left the company' }, headers });
    expect(api.banUser).toHaveBeenNthCalledWith(2, { body: { userId: 'u2' }, headers });
    expect(api.unbanUser).toHaveBeenCalledWith({ body: { userId: 'u1' }, headers });
  });

  it('creates the admin user on init', async () => {
    api.createUser.mockResolvedValue({ user: { id: '1' } });
    const service = await createService();

    await service.onModuleInit();

    expect(api.createUser).toHaveBeenCalledWith({
      body: {
        email: 'admin@example.com',
        password: 'Str0ng!pass',
        name: 'Admin User',
        role: 'admin',
        data: { firstname: 'Admin', lastname: 'User', emailVerified: true },
      },
    });
  });

  it('uses ADMIN_FIRSTNAME and ADMIN_LASTNAME when set', async () => {
    env.ADMIN_FIRSTNAME = 'Ada';
    env.ADMIN_LASTNAME = 'Lovelace';
    api.createUser.mockResolvedValue({ user: { id: '1' } });
    const service = await createService();

    await service.createAdminUser();

    expect(api.createUser.mock.calls[0][0].body).toMatchObject({
      name: 'Ada Lovelace',
      data: { firstname: 'Ada', lastname: 'Lovelace' },
    });
  });

  it('marks an existing admin as verified', async () => {
    api.createUser.mockRejectedValue(
      new APIError('BAD_REQUEST', {
        code: 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL',
        message: 'User already exists. Use another email.',
      }),
    );
    const service = await createService();

    await expect(service.createAdminUser()).resolves.toBeUndefined();
    expect(internalAdapter.updateUserByEmail).toHaveBeenCalledWith('admin@example.com', {
      emailVerified: true,
    });
  });

  it('promotes the users in SUPER_ADMIN_EMAILS who exist and are not super-admins', async () => {
    env = { SUPER_ADMIN_EMAILS: 'Ada@example.com, boss@example.com,ghost@example.com' };
    internalAdapter.findUserByEmail.mockImplementation(async (email: string) => {
      if (email === 'ada@example.com') {
        return { user: { id: 'u1', role: 'admin' } };
      }
      if (email === 'boss@example.com') {
        return { user: { id: 'u2', role: 'super-admin' } };
      }
      return null;
    });
    const service = await createService();

    await service.promoteSuperAdmins();

    expect(internalAdapter.updateUser).toHaveBeenCalledTimes(1);
    expect(internalAdapter.updateUser).toHaveBeenCalledWith('u1', { role: 'super-admin' });
  });

  it('skips when ADMIN_EMAIL or ADMIN_PASSWORD is missing', async () => {
    env = { ADMIN_EMAIL: 'admin@example.com' };
    const service = await createService();

    await service.createAdminUser();

    expect(api.createUser).not.toHaveBeenCalled();
  });

  it('rethrows other errors', async () => {
    const boom = new Error('database down');
    api.createUser.mockRejectedValue(boom);
    const service = await createService();

    await expect(service.createAdminUser()).rejects.toBe(boom);
  });

  it('sends the verification link back to the verify-email page', async () => {
    const service = await createService();

    await service.sendVerificationEmail('ada@example.com');

    expect(api.sendVerificationEmail).toHaveBeenCalledWith({
      body: { email: 'ada@example.com', callbackURL: '/verify-email' },
    });
  });

  it('sends the verification link to the central sign-in, with AUTH_WEB_URL', async () => {
    env.AUTH_WEB_URL = 'https://auth.dafne.localhost';
    const service = await createService();

    await service.sendVerificationEmail('ada@example.com');

    expect(api.sendVerificationEmail).toHaveBeenCalledWith({
      body: { email: 'ada@example.com', callbackURL: 'https://auth.dafne.localhost/verify-email' },
    });
  });

  it("sends the link from the admin's app, in their language", async () => {
    const service = await createService();

    await service.sendVerificationEmail('ada@example.com', { origin: 'https://hr-web.dafne.localhost', acceptLanguage: 'it' });

    const [{ request, asResponse }] = api.sendVerificationEmail.mock.calls[0];
    expect(asResponse).toBe(false);
    expect(request.headers.get('x-forwarded-host')).toBe('hr-web.dafne.localhost');
    expect(request.headers.get('x-forwarded-proto')).toBe('https');
    expect(request.headers.get('accept-language')).toBe('it');
  });

  describe('verificationRequest', () => {
    it('is undefined without an origin or a language', () => {
      expect(verificationRequest({})).toBeUndefined();
    });

    it('ignores an origin that is not a URL', () => {
      const request = verificationRequest({ origin: 'nope', acceptLanguage: 'en' });
      expect(request?.headers.has('x-forwarded-host')).toBe(false);
      expect(request?.headers.get('accept-language')).toBe('en');
    });
  });

  describe('apps', () => {
    it('replaces the default apps with the given ones, as admin for a global admin', async () => {
      api.createUser.mockResolvedValue({ user: { id: 'u1' } });
      const service = await createService();

      await service.createUser(
        { firstname: 'Ada', lastname: 'L', email: 'ada@example.com', password: 'Str0ng!pass', role: 'admin' },
        { emailVerified: false, apps: ['hr'] },
      );

      expect(tx.delete).toHaveBeenCalledWith(appAccess);
      expect(txInsert.values).toHaveBeenCalledWith([expect.objectContaining({ userId: 'u1', app: 'hr', role: 'admin' })]);
    });

    it('keeps the default apps without apps', async () => {
      api.createUser.mockResolvedValue({ user: { id: 'u1' } });
      const service = await createService();

      await service.createUser(
        { firstname: 'Ada', lastname: 'L', email: 'ada@example.com', password: 'Str0ng!pass', role: 'user' },
        { emailVerified: false },
      );

      expect(db.transaction).not.toHaveBeenCalled();
    });

    it('removes every app with an empty list', async () => {
      const service = await createService();

      await service.setApps('u1', []);

      expect(tx.delete).toHaveBeenCalledWith(appAccess);
      expect(tx.insert).not.toHaveBeenCalled();
    });

    it('knows the apps of APPS, else DEFAULT_APPS', async () => {
      env = { APPS: 'sales, hr,sales' };
      expect((await createService()).knownApps()).toEqual(['hr', 'sales']);
      env = { DEFAULT_APPS: 'sales' };
      expect((await createService()).knownApps()).toEqual(['sales']);
    });
  });
});
