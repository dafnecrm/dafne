import { authSchema as schema, type AuthDatabase as Database } from '@dafne/backend-database-auth';
import { InjectDrizzle } from '@nestjs/drizzle';
import { AuthService, type VerificationEmailSource } from '@dafne/backend-auth';
import { PermissionsVersion } from '@dafne/backend-user-groups/version';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { isAPIError } from 'better-auth/api';
import { and, asc, desc, eq, ilike, isNull, not, or, sql, type SQL } from 'drizzle-orm';
import {
  USER_FILTER_FIELDS,
  isSuperAdmin,
  parseTwoFactorChannels,
  type ListedUser,
  type SetUserTwoFactorBody,
  type BanUserBody,
  type CreateUserBody,
  type RoleValue,
  type UpdateUserBody,
  type ListUserOptionsQuery,
  type ListUsersQuery,
  type UserRole,
  type UserOption,
  type SetUserAppsBody,
  type UserDetail,
  type UserFilterField,
  type UsersList,
  msg,
} from '@dafne/contracts';
import type { CrudService } from '@dafne/backend-crud';

export const USERS_DEFAULT_PAGE_SIZE = 20;

const { user } = schema;

/** Not banned: a picker never offers a banned user. */
const notBanned = or(isNull(user.banned), not(user.banned))!;

/**
 * With one of `roles`: Better Auth's role may list several,
 * comma-separated.
 */
const hasRole = (roles: UserRole[]) =>
  sql`string_to_array(replace(${user.role}, ' ', ''), ',') && ${sql.param(roles)}::text[]`;

/** The admin acting on a user (the session's). */
type Actor = { id: string; role?: RoleValue };

/**
 * Where a user is created from: the admin's app (its APP_NAME, the
 * x-dafne-app header), whose public URL and language the verification
 * email follows.
 */
export interface CreateUserSource extends VerificationEmailSource {
  /** The only app the new user can use; DEFAULT_APPS without it. */
  app?: string;
}

/** Runs a Better Auth admin call: its 403 (e.g. superAdminGuard) as Nest's. */
async function asAdmin(call: () => Promise<void>) {
  try {
    await call();
  } catch (error) {
    if (isAPIError(error) && error.status === 'FORBIDDEN') {
      throw new ForbiddenException(error.message);
    }
    throw error;
  }
}

/** A user row as the API answers it: the 2FA fields read as the contract says. */
function toListedUser<T extends typeof user.$inferSelect>(row: T): Omit<T, 'twoFactorEnabled' | 'twoFactorChannels' | 'twoFactorTrustDevice'> & ListedUser {
  return {
    ...row,
    twoFactorEnabled: !!row.twoFactorEnabled,
    twoFactorChannels: parseTwoFactorChannels(row.twoFactorChannels),
    twoFactorTrustDevice: !!row.twoFactorTrustDevice,
  };
}

/** What a picker shows of a user. */
const optionColumns = { id: user.id, name: user.name, role: user.role };

/** Escapes LIKE wildcards so the value is matched literally. */
const escapeLike = (value: string) => value.replace(/[\\%_]/g, '\\$&');

const contains =
  (column: typeof user.email | typeof user.name) => (value: string) =>
    ilike(column, `%${escapeLike(value)}%`);

/** The condition each filter field uses: the backend picks the operator. */
const USER_FILTERS: Record<UserFilterField, (value: string) => SQL> = {
  email: contains(user.email),
  name: contains(user.name),
  role: (value) => eq(user.role, value),
  banned: (value) => eq(user.banned, value === 'true'),
};

@Injectable()
export class UsersService
  implements
    Pick<
      CrudService<string, ListUsersQuery, UsersList, CreateUserBody, UserDetail>,
      // Not `create`: it takes where the user is created from (CreateUserSource), not the CRUD actor.
      'list' | 'get'
    >
{
  private readonly logger = new Logger(UsersService.name);

  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly auth: AuthService,
    private readonly permissionsVersion: PermissionsVersion,
  ) {}

  /**
   * Creates a user (admins only, checked by the controller) with the
   * password the admin picked, and sends them the verification link: they
   * can sign in once they click it. Created from an app (`source.app`),
   * they can use only that app; otherwise DEFAULT_APPS. The link goes back
   * to `source.origin`. Throws 409 if the email is taken.
   */
  async create(body: CreateUserBody, source: CreateUserSource = {}): Promise<UserDetail> {
    const { app, ...emailSource } = source;
    let id: string;
    try {
      id = await this.auth.createUser(body, { emailVerified: false, apps: app ? [app] : undefined });
    } catch (error) {
      if (
        isAPIError(error) &&
        error.body?.code === 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL'
      ) {
        throw new ConflictException(msg('users.email.taken'));
      }
      throw error;
    }
    try {
      await this.auth.sendVerificationEmail(body.email, emailSource);
    } catch (error) {
      // The user exists anyway: signing in sends them a new link. Ids, never addresses.
      this.logger.error(`Verification email to user ${id} failed`, error);
    }
    return this.get(id);
  }

  /**
   * Updates a user's names and role (admins only, checked by the
   * controller), as the admin of `headers` (Better Auth checks them again
   * and logs the change). Only a super-admin (`actorRole`) grants
   * super-admin or changes a super-admin. 404 if the user doesn't exist.
   */
  async update(id: string, body: UpdateUserBody, actorRole: RoleValue, headers: Headers): Promise<UserDetail> {
    const [found] = await this.db.select({ role: user.role }).from(user).where(eq(user.id, id));
    if (!found) {
      throw new NotFoundException(msg('users.notFound'));
    }
    if (!isSuperAdmin(actorRole)) {
      if (isSuperAdmin(body.role)) {
        throw new ForbiddenException(msg('users.role.superAdminRequired'));
      }
      if (isSuperAdmin(found.role)) {
        throw new ForbiddenException(msg('users.superAdminTarget'));
      }
    }
    await asAdmin(() => this.auth.updateUser(id, body, headers));
    return this.get(id);
  }

  /**
   * Deletes a user for good (admins only, checked by the controller), as
   * the admin of `headers` (Better Auth checks them again and logs it).
   * Nobody deletes themselves (`actor`), and only a super-admin deletes a
   * super-admin. 404 if the user doesn't exist.
   */
  async delete(id: string, actor: Actor, headers: Headers): Promise<void> {
    await this.checkTarget(id, actor, 'users.deleteSelf');
    await asAdmin(() => this.auth.removeUser(id, headers));
  }

  /**
   * Bans a user (admins only, checked by the controller), as the admin of
   * `headers`: they can't sign in until unbanned, and their sessions end.
   * Nobody bans themselves, and only a super-admin bans a super-admin.
   */
  async ban(id: string, body: BanUserBody, actor: Actor, headers: Headers): Promise<UserDetail> {
    await this.checkTarget(id, actor, 'users.banSelf');
    await asAdmin(() => this.auth.banUser(id, body.reason, headers));
    return this.get(id);
  }

  /**
   * Sets a user's two-factor authentication (admins only, checked by the
   * controller), as the admin of `headers`. Admins may set their own; only
   * a super-admin sets a super-admin's.
   */
  async setTwoFactor(id: string, body: SetUserTwoFactorBody, actor: Actor, headers: Headers): Promise<UserDetail> {
    await this.checkTarget(id, actor);
    await asAdmin(() => this.auth.setTwoFactor(id, body, headers));
    return this.get(id);
  }

  /** Deletes one of a user's passkeys (a lost device), as `setTwoFactor` checks. 404 if they have no such passkey. */
  async removePasskey(id: string, passkeyId: string, actor: Actor): Promise<void> {
    await this.checkTarget(id, actor);
    if (!(await this.auth.removePasskey(id, passkeyId))) {
      throw new NotFoundException(msg('users.passkeyNotFound'));
    }
    this.logger.log(`Passkey ${passkeyId} of user ${id} removed by ${actor.id}`);
  }

  /**
   * Replaces the apps a user can use (admins only, checked by the
   * controller), as `setTwoFactor` checks. Drops every app's cached
   * permissions: the all-users groups apply only to the users of the app.
   */
  async setApps(id: string, body: SetUserAppsBody, actor: Actor): Promise<UserDetail> {
    await this.checkTarget(id, actor);
    await this.auth.setApps(id, body.apps);
    await this.permissionsVersion.bump();
    this.logger.log(`Apps of user ${id} set to [${body.apps.map((a) => `${a.app}:${a.role}`).join(', ')}] by ${actor.id}`);
    return this.get(id);
  }

  /** The apps an admin can give a user (APPS of apps/auth/api). */
  knownApps(): string[] {
    return this.auth.knownApps();
  }

  /** Lifts a user's ban, as `ban` checks. */
  async unban(id: string, actor: Actor, headers: Headers): Promise<UserDetail> {
    await this.checkTarget(id, actor, 'users.banSelf');
    await asAdmin(() => this.auth.unbanUser(id, headers));
    return this.get(id);
  }

  /**
   * Checks `actor` may act on the user `id`: 404 if they don't exist, 400
   * (`selfMessage`, when given) on themselves, 403 on a super-admin unless
   * a super-admin.
   */
  private async checkTarget(id: string, actor: Actor, selfMessage?: 'users.deleteSelf' | 'users.banSelf') {
    const [found] = await this.db.select({ role: user.role }).from(user).where(eq(user.id, id));
    if (!found) {
      throw new NotFoundException(msg('users.notFound'));
    }
    if (selfMessage && id === actor.id) {
      throw new BadRequestException(msg(selfMessage));
    }
    if (isSuperAdmin(found.role) && !isSuperAdmin(actor.role)) {
      throw new ForbiddenException(msg('users.superAdminTarget'));
    }
  }

  /** Lists users, paged and sorted, filtered by every field given (AND). */
  async list(query: ListUsersQuery = {}): Promise<UsersList> {
    const {
      limit = USERS_DEFAULT_PAGE_SIZE,
      offset = 0,
      sortBy = 'createdAt',
      sortDirection = 'desc',
    } = query;
    const { db } = this;
    const conditions = USER_FILTER_FIELDS.flatMap((field) => {
      const value = query[field];
      return value ? [USER_FILTERS[field](value)] : [];
    });
    const where = conditions.length ? and(...conditions) : undefined;
    const direction = sortDirection === 'asc' ? asc : desc;

    const [users, total] = await Promise.all([
      db
        .select()
        .from(user)
        .where(where)
        .orderBy(direction(user[sortBy]), asc(user.id))
        .limit(limit)
        .offset(offset),
      db.$count(user, where),
    ]);

    return { items: users.map(toListedUser), total, limit, offset };
  }

  /**
   * The users a picker offers, by name: those whose name contains
   * `search`, only those with one of `roles` when given, never banned
   * ones. Only ids, names and roles: anyone signed in may ask.
   */
  async listOptions(query: ListUserOptionsQuery = {}): Promise<UserOption[]> {
    const { search, roles, limit = USERS_DEFAULT_PAGE_SIZE } = query;
    const conditions: SQL[] = [notBanned];
    if (search) {
      conditions.push(contains(user.name)(search));
    }
    if (roles?.length) {
      conditions.push(hasRole(roles));
    }
    return this.db
      .select(optionColumns)
      .from(user)
      .where(and(...conditions))
      .orderBy(asc(user.name), asc(user.id))
      .limit(limit);
  }

  /**
   * One user as a picker shows them (a value it already has), banned ones
   * included: the record still names them. 404 if they don't exist.
   */
  async getOption(id: string): Promise<UserOption> {
    const [found] = await this.db
      .select(optionColumns)
      .from(user)
      .where(eq(user.id, id));
    if (!found) {
      throw new NotFoundException(msg('users.notFound'));
    }
    return found;
  }

  /**
   * One user with their Better Auth accounts (sign-in methods, e.g.
   * "credential", "google"), their active sessions and when they were last
   * active. Tokens and passwords are never selected.
   */
  async get(id: string): Promise<UserDetail> {
    const found = await this.db.query.user.findFirst({
      where: { id },
      with: {
        accounts: {
          columns: { id: true, providerId: true, createdAt: true },
          orderBy: { createdAt: 'asc' },
        },
        apps: {
          columns: { app: true, role: true },
          orderBy: { app: 'asc' },
        },
        // Deleted groups are kept in the table, but hidden everywhere.
        groups: {
          columns: { name: true },
          where: { deletedAt: { isNull: true } },
          orderBy: { name: 'asc' },
        },
        passkeys: {
          columns: { id: true, name: true, deviceType: true, createdAt: true },
          orderBy: { createdAt: 'asc' },
        },
        sessions: {
          columns: {
            id: true,
            createdAt: true,
            updatedAt: true,
            expiresAt: true,
            ipAddress: true,
            userAgent: true,
            impersonatedBy: true,
          },
          orderBy: { updatedAt: 'desc' },
        },
      },
    });
    if (!found) {
      throw new NotFoundException(msg('users.notFound'));
    }

    const { accounts, sessions, passkeys, apps, ...rest } = found;
    const now = new Date();
    return {
      ...toListedUser(rest),
      passkeys,
      apps: apps.map(({ app, role }) => ({ app, role: role === 'admin' ? 'admin' : 'user' })),
      providers: [...new Set(accounts.map((a) => a.providerId))],
      accounts,
      // Expired sessions still count as activity, but aren't listed.
      lastActiveAt: sessions[0]?.updatedAt ?? null,
      sessions: sessions.filter((s) => s.expiresAt > now),
      groups: found.groups.map(g => g.name)
    };
  }
}
