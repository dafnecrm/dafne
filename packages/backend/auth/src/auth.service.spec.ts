import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { AuthService as BetterAuthService } from '@thallesp/nestjs-better-auth';
import { APIError } from 'better-auth/api';
import { AuthService } from './auth.service.js';

describe('AuthService', () => {
  const api = { createUser: vi.fn(), sendVerificationEmail: vi.fn(), adminUpdateUser: vi.fn(), removeUser: vi.fn(), banUser: vi.fn(), unbanUser: vi.fn() };
  const internalAdapter = { updateUserByEmail: vi.fn(), findUserByEmail: vi.fn(), updateUser: vi.fn() };
  const instance = { $context: Promise.resolve({ internalAdapter }) };
  let env: Record<string, string>;

  async function createService() {
    const module = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: BetterAuthService, useValue: { api, instance } },
        { provide: ConfigService, useValue: { get: (key: string) => env[key] } },
      ],
    }).compile();
    return module.get(AuthService);
  }

  beforeEach(() => {
    vi.resetAllMocks();
    env = { ADMIN_EMAIL: 'admin@example.com', ADMIN_PASSWORD: 'Str0ng!pass' };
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
});
