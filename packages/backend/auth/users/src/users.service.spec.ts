import { authSchema as schema } from '@dafne/backend-database-auth';
import { getDrizzleToken } from '@nestjs/drizzle';
import { AuthService } from '@dafne/backend-auth';
import { createUserBodySchema } from '@dafne/contracts';
import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { APIError } from 'better-auth/api';
import { Test, TestingModule } from '@nestjs/testing';
import { and, asc, desc, eq, ilike, isNull, not, or } from 'drizzle-orm';
import { PgDialect } from 'drizzle-orm/pg-core';
import { PermissionsVersion } from '@dafne/backend-user-groups/version';
import { UsersService } from './users.service.js';

describe('UsersService', () => {
  let service: UsersService;
  const rows = [{ id: '1', email: 'ada@example.com' }];
  // Chainable stand-in for db.select().from().where().orderBy().limit().offset()
  const query = {
    from: vi.fn(),
    where: vi.fn(),
    orderBy: vi.fn(),
    limit: vi.fn(),
    offset: vi.fn(),
  };
  const findFirst = vi.fn();
  const db = {
    select: vi.fn(),
    $count: vi.fn(),
    query: { user: { findFirst } },
  };

  const auth = { createUser: vi.fn(), sendVerificationEmail: vi.fn(), updateUser: vi.fn(), removeUser: vi.fn(), banUser: vi.fn(), unbanUser: vi.fn(), setTwoFactor: vi.fn(), removePasskey: vi.fn(), setApps: vi.fn(), knownApps: vi.fn() };
  const permissionsVersion = { bump: vi.fn() };
  /** The 2FA fields of a user who has none set. */
  const noTwoFactor = { twoFactorEnabled: false, twoFactorChannels: ['email'], twoFactorTrustDevice: false };

  beforeEach(async () => {
    vi.resetAllMocks();
    db.select.mockReturnValue(query);
    query.from.mockReturnValue(query);
    query.where.mockReturnValue(query);
    query.orderBy.mockReturnValue(query);
    query.limit.mockReturnValue(query);
    query.offset.mockResolvedValue(rows);
    db.$count.mockResolvedValue(42);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: getDrizzleToken(), useValue: db },
        { provide: AuthService, useValue: auth },
        { provide: PermissionsVersion, useValue: permissionsVersion },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  it('lists users with default paging and sorting', async () => {
    await expect(service.list()).resolves.toEqual({
      items: rows.map((row) => ({ ...row, ...noTwoFactor })),
      total: 42,
      limit: 20,
      offset: 0,
    });
    expect(query.from).toHaveBeenCalledWith(schema.user);
    expect(query.where).toHaveBeenCalledWith(undefined);
    expect(query.orderBy).toHaveBeenCalledWith(
      desc(schema.user.createdAt),
      asc(schema.user.id),
    );
    expect(query.limit).toHaveBeenCalledWith(20);
    expect(query.offset).toHaveBeenCalledWith(0);
    expect(db.$count).toHaveBeenCalledWith(schema.user, undefined);
  });

  it('passes paging and filters email with contains', async () => {
    await service.list({ limit: 5, offset: 10, email: 'ada' });

    const where = and(ilike(schema.user.email, '%ada%'));
    expect(query.where).toHaveBeenCalledWith(where);
    expect(db.$count).toHaveBeenCalledWith(schema.user, where);
    expect(query.limit).toHaveBeenCalledWith(5);
    expect(query.offset).toHaveBeenCalledWith(10);
  });

  it('filters name with contains and escapes LIKE wildcards', async () => {
    await service.list({ name: '50%_a' });

    expect(query.where).toHaveBeenCalledWith(
      and(ilike(schema.user.name, '%50\\%\\_a%')),
    );
  });

  it('filters role and banned with equals', async () => {
    await service.list({ role: 'admin', banned: 'false' });

    expect(query.where).toHaveBeenCalledWith(
      and(eq(schema.user.role, 'admin'), eq(schema.user.banned, false)),
    );
  });

  it('combines every filter with AND', async () => {
    await service.list({
      email: 'ada',
      name: 'Ada',
      role: 'user',
      banned: 'true',
    });

    expect(query.where).toHaveBeenCalledWith(
      and(
        ilike(schema.user.email, '%ada%'),
        ilike(schema.user.name, '%Ada%'),
        eq(schema.user.role, 'user'),
        eq(schema.user.banned, true),
      ),
    );
  });

  it('ignores empty filter values', async () => {
    await service.list({ email: '', role: '' });

    expect(query.where).toHaveBeenCalledWith(undefined);
  });

  it('sorts by the given field and direction', async () => {
    await service.list({ sortBy: 'email', sortDirection: 'asc' });

    expect(query.orderBy).toHaveBeenCalledWith(
      asc(schema.user.email),
      asc(schema.user.id),
    );
  });

  describe('get', () => {
    it('returns the user with accounts, active sessions and last activity', async () => {
      const lastActive = new Date('2026-10-01T10:00:00Z');
      const active = {
        id: 's1',
        updatedAt: new Date(),
        expiresAt: new Date(Date.now() + 60_000),
      };
      const expired = {
        id: 's2',
        updatedAt: lastActive,
        expiresAt: new Date(Date.now() - 60_000),
      };
      const accounts = [
        { id: 'a1', providerId: 'credential' },
        { id: 'a2', providerId: 'google' },
        { id: 'a3', providerId: 'google' },
      ];
      findFirst.mockResolvedValue({
        id: '1',
        email: 'ada@example.com',
        accounts,
        sessions: [active, expired],
        groups: [{ name: 'Commerciali' }, { name: 'Ufficio' }],
        apps: [{ app: 'hr', role: 'user' }, { app: 'sales', role: 'admin' }],
        passkeys: [],
        twoFactorEnabled: true,
        twoFactorChannels: 'email,passkey',
        twoFactorTrustDevice: null,
      });

      await expect(service.get('1')).resolves.toEqual({
        id: '1',
        email: 'ada@example.com',
        twoFactorEnabled: true,
        twoFactorChannels: ['email', 'passkey'],
        twoFactorTrustDevice: false,
        passkeys: [],
        providers: ['credential', 'google'],
        accounts,
        lastActiveAt: active.updatedAt,
        sessions: [active],
        groups: ['Commerciali', 'Ufficio'],
        apps: [{ app: 'hr', role: 'user' }, { app: 'sales', role: 'admin' }],
      });
      expect(findFirst.mock.calls[0][0]).toMatchObject({ where: { id: '1' } });
    });

    it('never selects tokens or passwords', async () => {
      findFirst.mockResolvedValue({ id: '1', accounts: [], sessions: [], groups: [], apps: [] });
      await service.get('1');

      const { with: relations } = findFirst.mock.calls[0][0];
      expect(relations.sessions.columns).not.toHaveProperty('token');
      expect(relations.accounts.columns).not.toHaveProperty('password');
      expect(relations.accounts.columns).not.toHaveProperty('accessToken');
    });

    it('counts expired sessions as activity', async () => {
      const lastActive = new Date('2026-10-01T10:00:00Z');
      findFirst.mockResolvedValue({
        id: '1',
        accounts: [],
        sessions: [{ updatedAt: lastActive, expiresAt: new Date(0) }],
        groups: [],
        apps: [],
      });

      await expect(service.get('1')).resolves.toMatchObject({
        lastActiveAt: lastActive,
        sessions: [],
      });
    });

    it('has no last activity without sessions', async () => {
      findFirst.mockResolvedValue({ id: '1', accounts: [], sessions: [], groups: [], apps: [] });

      await expect(service.get('1')).resolves.toMatchObject({
        providers: [],
        accounts: [],
        sessions: [],
        lastActiveAt: null,
      });
    });

    it('throws 404 when the user does not exist', async () => {
      findFirst.mockResolvedValue(undefined);

      await expect(service.get('nope')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('create', () => {
    const body = createUserBodySchema.parse({
      firstname: 'Ada',
      lastname: 'Lovelace',
      email: 'ada@example.com',
      password: 'Str0ng!pass',
    });

    it('creates the user unverified, sends the link and returns their detail', async () => {
      auth.createUser.mockResolvedValue('u1');
      findFirst.mockResolvedValue({ id: 'u1', accounts: [], sessions: [], groups: [], apps: [] });

      await expect(service.create(body)).resolves.toMatchObject({
        id: 'u1',
      });
      expect(auth.createUser).toHaveBeenCalledWith(
        { ...body, role: 'user' },
        { emailVerified: false, apps: undefined },
      );
      expect(auth.sendVerificationEmail).toHaveBeenCalledWith(
        'ada@example.com',
        {},
      );
      expect(findFirst.mock.calls[0][0].where).toEqual({ id: 'u1' });
    });

    it('gives only the app it is created from, the link to its origin', async () => {
      auth.createUser.mockResolvedValue('u1');
      findFirst.mockResolvedValue({ id: 'u1', accounts: [], sessions: [], groups: [], apps: [] });

      await service.create(body, { app: 'hr', origin: 'https://hr-web.dafne.localhost', acceptLanguage: 'it' });

      expect(auth.createUser).toHaveBeenCalledWith({ ...body, role: 'user' }, { emailVerified: false, apps: ['hr'] });
      expect(auth.sendVerificationEmail).toHaveBeenCalledWith('ada@example.com', {
        origin: 'https://hr-web.dafne.localhost',
        acceptLanguage: 'it',
      });
    });

    it('still returns the user when the email fails', async () => {
      auth.createUser.mockResolvedValue('u1');
      auth.sendVerificationEmail.mockRejectedValue(new Error('no API key'));
      findFirst.mockResolvedValue({ id: 'u1', accounts: [], sessions: [], groups: [], apps: [] });

      await expect(service.create(body)).resolves.toMatchObject({
        id: 'u1',
      });
    });

    it('throws 409 when the email is taken', async () => {
      auth.createUser.mockRejectedValue(
        new APIError('BAD_REQUEST', {
          code: 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL',
          message: 'User already exists. Use another email.',
        }),
      );

      await expect(service.create(body)).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(auth.sendVerificationEmail).not.toHaveBeenCalled();
    });
  });

  describe('setApps', () => {
    const admin = { id: 'a1', role: 'admin' };
    const apps = [{ app: 'sales', role: 'user' as const }];

    it("replaces the user's apps and drops the cached permissions", async () => {
      query.where.mockResolvedValueOnce([{ role: 'salesrep' }]);
      findFirst.mockResolvedValue({ id: 'u1', accounts: [], sessions: [], groups: [], apps: [{ app: 'sales', role: 'user' }] });

      await expect(service.setApps('u1', { apps }, admin)).resolves.toMatchObject({ apps });
      expect(auth.setApps).toHaveBeenCalledWith('u1', apps);
      expect(permissionsVersion.bump).toHaveBeenCalled();
    });

    it("refuses, for an admin, a super-admin's and a missing user", async () => {
      query.where.mockResolvedValueOnce([{ role: 'super-admin' }]);
      await expect(service.setApps('u1', { apps }, admin)).rejects.toBeInstanceOf(ForbiddenException);
      query.where.mockResolvedValueOnce([]);
      await expect(service.setApps('nope', { apps }, admin)).rejects.toBeInstanceOf(NotFoundException);
      expect(auth.setApps).not.toHaveBeenCalled();
    });
  });

  describe('listOptions', () => {
    const options = [{ id: 'u1', name: 'Ada Lovelace', role: 'salesrep' }];
    const notBanned = or(isNull(schema.user.banned), not(schema.user.banned));

    it('lists ids, names and roles by name, never banned users', async () => {
      query.limit.mockResolvedValueOnce(options);

      await expect(service.listOptions({ search: 'ada' })).resolves.toEqual(options);
      expect(db.select).toHaveBeenCalledWith({ id: schema.user.id, name: schema.user.name, role: schema.user.role });
      expect(query.where).toHaveBeenCalledWith(and(notBanned, ilike(schema.user.name, '%ada%')));
      expect(query.orderBy).toHaveBeenCalledWith(asc(schema.user.name), asc(schema.user.id));
      expect(query.limit).toHaveBeenCalledWith(20);
    });

    it('keeps the users with one of the roles', async () => {
      query.limit.mockResolvedValueOnce(options);

      await expect(service.listOptions({ roles: ['salesrep', 'backoffice'], limit: 5 })).resolves.toEqual(options);
      const where = query.where.mock.calls[0][0];
      const { sql: text, params } = new PgDialect().sqlToQuery(where);
      expect(text).toContain(`string_to_array(replace("auth"."user"."role", ' ', ''), ',') && $`);
      expect(params).toContainEqual(['salesrep', 'backoffice']);
      expect(query.limit).toHaveBeenCalledWith(5);
    });
  });

  describe('getOption', () => {
    it("returns the user's id, name and role", async () => {
      query.where.mockResolvedValueOnce([{ id: 'u1', name: 'Ada Lovelace', role: 'user' }]);

      await expect(service.getOption('u1')).resolves.toEqual({ id: 'u1', name: 'Ada Lovelace', role: 'user' });
      expect(query.where).toHaveBeenCalledWith(eq(schema.user.id, 'u1'));
    });

    it('throws 404 when the user does not exist', async () => {
      query.where.mockResolvedValueOnce([]);

      await expect(service.getOption('nope')).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('update', () => {
    const body = { firstname: 'Ada', lastname: 'Lovelace', role: 'salesrep' as const };
    const headers = new Headers();

    it('updates the user as the admin and returns them', async () => {
      query.where.mockResolvedValueOnce([{ role: 'user' }]);
      findFirst.mockResolvedValue({ id: 'u1', accounts: [], sessions: [], groups: [], apps: [] });

      await expect(service.update('u1', body, 'admin', headers)).resolves.toMatchObject({ id: 'u1' });
      expect(auth.updateUser).toHaveBeenCalledWith('u1', body, headers);
    });

    it('throws 404 when the user does not exist', async () => {
      query.where.mockResolvedValueOnce([]);

      await expect(service.update('nope', body, 'admin', headers)).rejects.toBeInstanceOf(NotFoundException);
      expect(auth.updateUser).not.toHaveBeenCalled();
    });

    it('lets only a super-admin grant super-admin or change a super-admin', async () => {
      query.where.mockResolvedValueOnce([{ role: 'user' }]);
      await expect(
        service.update('u1', { ...body, role: 'super-admin' }, 'admin', headers),
      ).rejects.toBeInstanceOf(ForbiddenException);

      query.where.mockResolvedValueOnce([{ role: 'super-admin' }]);
      await expect(service.update('u1', body, 'admin', headers)).rejects.toBeInstanceOf(ForbiddenException);
      expect(auth.updateUser).not.toHaveBeenCalled();

      query.where.mockResolvedValueOnce([{ role: 'super-admin' }]);
      findFirst.mockResolvedValue({ id: 'u1', accounts: [], sessions: [], groups: [], apps: [] });
      await expect(service.update('u1', body, 'super-admin', headers)).resolves.toMatchObject({ id: 'u1' });
    });
  });

  describe('delete', () => {
    const headers = new Headers();
    const admin = { id: 'a1', role: 'admin' };

    it('deletes the user as the admin', async () => {
      query.where.mockResolvedValueOnce([{ role: 'salesrep' }]);

      await service.delete('u1', admin, headers);
      expect(auth.removeUser).toHaveBeenCalledWith('u1', headers);
    });

    it('throws 404 when the user does not exist', async () => {
      query.where.mockResolvedValueOnce([]);

      await expect(service.delete('nope', admin, headers)).rejects.toBeInstanceOf(NotFoundException);
    });

    it('refuses to delete yourself', async () => {
      query.where.mockResolvedValueOnce([{ role: 'admin' }]);

      await expect(service.delete('a1', admin, headers)).rejects.toBeInstanceOf(BadRequestException);
      expect(auth.removeUser).not.toHaveBeenCalled();
    });

    it('lets only a super-admin delete a super-admin', async () => {
      query.where.mockResolvedValueOnce([{ role: 'super-admin' }]);
      await expect(service.delete('u1', admin, headers)).rejects.toBeInstanceOf(ForbiddenException);
      expect(auth.removeUser).not.toHaveBeenCalled();

      query.where.mockResolvedValueOnce([{ role: 'super-admin' }]);
      await service.delete('u1', { id: 's1', role: 'super-admin' }, headers);
      expect(auth.removeUser).toHaveBeenCalledWith('u1', headers);
    });
  });

  describe('ban and unban', () => {
    const headers = new Headers();
    const admin = { id: 'a1', role: 'admin' };
    const detail = { id: 'u1', accounts: [], sessions: [], groups: [], apps: [] };

    it('bans with the reason and unbans, as the admin', async () => {
      query.where.mockResolvedValue([{ role: 'salesrep' }]);
      findFirst.mockResolvedValue(detail);

      await expect(service.ban('u1', { reason: 'Left' }, admin, headers)).resolves.toMatchObject({ id: 'u1' });
      expect(auth.banUser).toHaveBeenCalledWith('u1', 'Left', headers);
      await expect(service.unban('u1', admin, headers)).resolves.toMatchObject({ id: 'u1' });
      expect(auth.unbanUser).toHaveBeenCalledWith('u1', headers);
    });

    it('refuses yourself and, for an admin, a super-admin', async () => {
      query.where.mockResolvedValueOnce([{ role: 'admin' }]);
      await expect(service.ban('a1', { reason: null }, admin, headers)).rejects.toBeInstanceOf(BadRequestException);

      query.where.mockResolvedValueOnce([{ role: 'super-admin' }]);
      await expect(service.ban('u1', { reason: null }, admin, headers)).rejects.toBeInstanceOf(ForbiddenException);
      expect(auth.banUser).not.toHaveBeenCalled();
    });

    it("turns Better Auth's 403 into Nest's", async () => {
      query.where.mockResolvedValueOnce([{ role: 'user' }]);
      auth.banUser.mockRejectedValueOnce(new APIError('FORBIDDEN', { message: 'No' }));

      await expect(service.ban('u1', { reason: null }, admin, headers)).rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  describe('two-factor', () => {
    const headers = new Headers();
    const admin = { id: 'a1', role: 'admin' };
    const body = { enabled: true, channels: ['email' as const, 'passkey' as const], trustDevice: false };

    it("sets a user's 2FA as the admin, their own included", async () => {
      query.where.mockResolvedValue([{ role: 'salesrep' }]);
      findFirst.mockResolvedValue({ id: 'a1', accounts: [], sessions: [], groups: [], apps: [], passkeys: [] });

      await expect(service.setTwoFactor('a1', body, admin, headers)).resolves.toMatchObject({ id: 'a1' });
      expect(auth.setTwoFactor).toHaveBeenCalledWith('a1', body, headers);
    });

    it("refuses, for an admin, a super-admin's and a missing user", async () => {
      query.where.mockResolvedValueOnce([{ role: 'super-admin' }]);
      await expect(service.setTwoFactor('u1', body, admin, headers)).rejects.toBeInstanceOf(ForbiddenException);
      query.where.mockResolvedValueOnce([]);
      await expect(service.setTwoFactor('u2', body, admin, headers)).rejects.toBeInstanceOf(NotFoundException);
      expect(auth.setTwoFactor).not.toHaveBeenCalled();
    });

    it("removes one of the user's passkeys, 404 when they have no such passkey", async () => {
      query.where.mockResolvedValue([{ role: 'user' }]);
      auth.removePasskey.mockResolvedValueOnce(true).mockResolvedValueOnce(false);

      await expect(service.removePasskey('u1', 'p1', admin)).resolves.toBeUndefined();
      expect(auth.removePasskey).toHaveBeenCalledWith('u1', 'p1');
      await expect(service.removePasskey('u1', 'p2', admin)).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
