import { createUserBodySchema, listUserOptionsQuerySchema, listUsersQuerySchema } from './users.ts';

describe('listUsersQuerySchema', () => {
  it('turns limit and offset into numbers and keeps the filters', () => {
    expect(
      listUsersQuerySchema.parse({
        limit: '10',
        offset: '0',
        role: 'admin',
        banned: 'true',
        sortBy: 'createdAt',
        sortDirection: 'desc',
      }),
    ).toEqual({
      limit: 10,
      offset: 0,
      role: 'admin',
      banned: 'true',
      sortBy: 'createdAt',
      sortDirection: 'desc',
    });
  });

  it('rejects a bad banned value, sort field or unknown param', () => {
    for (const query of [
      { banned: 'yes' },
      { sortBy: 'password' },
      { foo: '1' },
    ]) {
      expect(listUsersQuerySchema.safeParse(query).success).toBe(false);
    }
  });
});

describe('createUserBodySchema', () => {
  const valid = {
    firstname: ' Ada ',
    lastname: 'Lovelace',
    email: ' ada@example.com ',
    password: 'Str0ng!pass',
  };

  it('trims names and email and defaults the role to user', () => {
    expect(createUserBodySchema.parse(valid)).toEqual({
      firstname: 'Ada',
      lastname: 'Lovelace',
      email: 'ada@example.com',
      password: 'Str0ng!pass',
      role: 'user',
    });
  });

  it('rejects a weak password, an unknown role and unknown fields', () => {
    for (const body of [
      { ...valid, password: 'password' },
      { ...valid, role: 'owner' },
      { ...valid, emailVerified: false },
    ]) {
      expect(createUserBodySchema.safeParse(body).success).toBe(false);
    }
  });
});

describe('listUserOptionsQuerySchema', () => {
  it('takes a search, roles (comma-separated, each once) and a limit', () => {
    expect(listUserOptionsQuerySchema.parse({ search: ' ada ', roles: 'salesrep, backoffice,salesrep', limit: '5' })).toEqual({
      search: 'ada',
      roles: ['salesrep', 'backoffice'],
      limit: 5,
    });
    expect(listUserOptionsQuerySchema.parse({ roles: ['backoffice'] }).roles).toEqual(['backoffice']);
  });

  it('refuses an unknown role and other params', () => {
    expect(listUserOptionsQuerySchema.safeParse({ roles: 'salesrep,manager' }).success).toBe(false);
    expect(listUserOptionsQuerySchema.safeParse({ email: 'ada' }).success).toBe(false);
  });
});
