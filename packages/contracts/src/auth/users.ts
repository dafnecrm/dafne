import { z } from 'zod';
import { optionalText, pageQuery, requiredText, SORT_DIRECTIONS, type Page } from '../common.ts';
import { msg } from '../messages/index.ts';
import { USER_ROLES } from './roles.ts';
import type { TwoFactorChannelId, UserPasskey } from './two-factor.ts';

/* ---------- Requests ---------- */

/**
 * First and last name: max 127 each, so Better Auth's `name` ("first
 * last", varchar(255)) always fits. Same limit as the auth options.
 */
export const USER_NAME_MAX = 127;

/** At least 8 characters with an uppercase, a lowercase, a digit and a symbol. */
export const PASSWORD_PATTERN =
  /^(?=.*[A-Z])(?=.*[a-z])(?=.*\d)(?=.*[!@#$%^&*]).{8,}$/;

export const passwordSchema = z
  .string()
  .max(128) // Better Auth's limit
  .regex(PASSWORD_PATTERN, {
    error:
      'Password must contain minimum 8 characters, at least one uppercase letter, one lowercase letter, one number and one special character',
  });

/**
 * Body of POST /users (admins only). The admin picks the password and tells
 * the user, who gets a verification link by email and can sign in once they
 * click it (as after sign-up).
 */
export const createUserBodySchema = z.strictObject({
  firstname: requiredText(USER_NAME_MAX, msg('users.firstname.required')),
  lastname: requiredText(USER_NAME_MAX, msg('users.lastname.required')),
  email: z
    .string()
    .trim()
    .pipe(z.email({ error: msg('common.email.invalid') }).max(255)),
  password: passwordSchema,
  /** Defaults to user. */
  role: z.enum(USER_ROLES).default('user'),
});
export type CreateUserBodyInput = z.input<typeof createUserBodySchema>;
export type CreateUserBody = z.output<typeof createUserBodySchema>;

/**
 * Body of PUT /users/:id (admins only): the whole editable user. The email
 * and the password aren't changed here (the email is how they sign in and
 * was verified; the password is theirs).
 */
export const updateUserBodySchema = createUserBodySchema
  .omit({ email: true, password: true })
  .extend({ role: z.enum(USER_ROLES) });
export type UpdateUserBodyInput = z.input<typeof updateUserBodySchema>;
export type UpdateUserBody = z.output<typeof updateUserBodySchema>;

/**
 * Body of POST /users/:id/ban (admins only): the user can't sign in until
 * unbanned (POST /users/:id/unban), and their sessions end.
 */
export const banUserBodySchema = z.strictObject({
  /** Shown to admins on the user's page; blank for none. */
  reason: optionalText(z.string().max(255)),
});
export type BanUserBodyInput = z.input<typeof banUserBodySchema>;
export type BanUserBody = z.output<typeof banUserBodySchema>;

/** A user's role in one app (auth.app_access.role). */
export const APP_ROLES = ['user', 'admin'] as const;
export type AppRole = (typeof APP_ROLES)[number];

/** An app's name in app_access (e.g. sales, hr): its APP_NAME. */
export const APP_NAME_PATTERN = /^[a-z][a-z0-9-]*$/;

/** One app a user can use, with their role in it. */
export const userAppSchema = z.strictObject({
  app: z.string().regex(APP_NAME_PATTERN).max(63),
  role: z.enum(APP_ROLES),
});
export type UserApp = z.output<typeof userAppSchema>;

/**
 * Body of PUT /users/:id/apps (admins only): every app the user can use
 * (auth.app_access), replacing the ones they have. Global admins use
 * every app anyway.
 */
export const setUserAppsBodySchema = z.strictObject({
  apps: z
    .array(userAppSchema)
    .max(50)
    .refine((apps) => new Set(apps.map((a) => a.app)).size === apps.length, {
      error: msg('users.apps.duplicate'),
    }),
});
export type SetUserAppsBodyInput = z.input<typeof setUserAppsBodySchema>;
export type SetUserAppsBody = z.output<typeof setUserAppsBodySchema>;

/** User fields the list can be sorted by. */
export const USER_SORT_FIELDS = [
  'name',
  'email',
  'role',
  'banned',
  'createdAt',
] as const;
export type UserSortField = (typeof USER_SORT_FIELDS)[number];

/**
 * User fields the list can be filtered by, each a query param of its own.
 * Filters combine with AND; the backend picks the operator for each one
 * (contains for email and name, equals for role and banned).
 */
export const USER_FILTER_FIELDS = ['email', 'name', 'role', 'banned'] as const;
export type UserFilterField = (typeof USER_FILTER_FIELDS)[number];

/** Query string of GET /users. */
export const listUsersQuerySchema = z.strictObject({
  ...pageQuery,
  /** Emails containing this text. */
  email: z.string().max(255).optional(),
  /** Names containing this text. */
  name: z.string().max(255).optional(),
  /** Exact role, e.g. "admin". */
  role: z.string().max(255).optional(),
  /** "true" for banned users, "false" for active ones. */
  banned: z.enum(['true', 'false']).optional(),
  /** Defaults to createdAt. */
  sortBy: z.enum(USER_SORT_FIELDS).optional(),
  /** Defaults to desc. */
  sortDirection: z.enum(SORT_DIRECTIONS).optional(),
});
export type ListUsersQuery = z.output<typeof listUsersQuerySchema>;

/* ---------- Responses (dates as Date; clients get Json<T>) ---------- */

/** A user in GET /users: the Better Auth user, admin fields included. */
export interface ListedUser {
  id: string;
  name: string;
  firstname: string;
  lastname: string;
  email: string;
  emailVerified: boolean;
  image: string | null;
  /** e.g. "admin" or "user". */
  role: string | null;
  banned: boolean | null;
  banReason: string | null;
  banExpires: Date | null;
  /** Whether sign-in asks for a second factor (set by admins). */
  twoFactorEnabled: boolean;
  /** The second factors the user may use (email when none was picked). */
  twoFactorChannels: TwoFactorChannelId[];
  /** Whether the user may trust a device for 30 days (no second factor there). */
  twoFactorTrustDevice: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/** Response of GET /users. */
export type UsersList = Page<ListedUser>;

/**
 * Query string of GET /users/options: the users a picker offers (any
 * signed-in user may ask, unlike GET /users), sorted by name.
 */
export const listUserOptionsQuerySchema = z.strictObject({
  /** Names containing this text (not emails: anyone may ask); all users when blank. */
  search: z.string().trim().max(255).optional(),
  /**
   * Only the users with one of these roles (`user.role`),
   * comma-separated in the query (`backoffice,salesrep`).
   */
  roles: z
    .preprocess(
      (value) => (typeof value === 'string' ? value.split(',').map((role) => role.trim()).filter(Boolean) : value),
      z.array(z.enum(USER_ROLES)).transform((roles) => [...new Set(roles)]),
    )
    .optional(),
  /** Defaults to 20. */
  limit: pageQuery.limit,
});
export type ListUserOptionsQuery = z.output<typeof listUserOptionsQuerySchema>;

/**
 * A user as a picker shows them (GET /users/options and
 * GET /users/options/:id): name and role, no email or ban, since anyone
 * can ask.
 */
export interface UserOption {
  id: string;
  name: string;
  /** Better Auth's role (USER_ROLES; several comma-separated), null when none. */
  role: string | null;
}

/** User info */
export interface UserInfo {
  id: string;
  name: string;
  role?: string | null;
  email: string;
}

/** User with role */
export interface UserWithRole {
  id: string;
  role?: string | null;
}

/** A Better Auth account: one way the user signs in. */
export interface UserAccount {
  id: string;
  /** e.g. "credential" (email and password) or "google". */
  providerId: string;
  /** When this sign-in method was linked. */
  createdAt: Date;
}

/** An active (not expired) Better Auth session. */
export interface UserActiveSession {
  id: string;
  /** When the user signed in. */
  createdAt: Date;
  /** Latest activity on this session. */
  updatedAt: Date;
  expiresAt: Date;
  ipAddress: string | null;
  userAgent: string | null;
  /** The admin's user ID when an admin is impersonating this user. */
  impersonatedBy: string | null;
}

/** Response of GET /users/:id and POST /users: the listed fields plus activity. */
export interface UserDetail extends ListedUser {
  /** Sign-in methods, e.g. "credential" (email and password) or "google". */
  providers: string[];
  accounts: UserAccount[];
  /** Active sessions, most recently used first. */
  sessions: UserActiveSession[];
  /** Latest session activity; null if never signed in. */
  lastActiveAt: Date | null;
  /** User group names */
  groups?: string[]
  /** The apps the user can use (auth.app_access), by name. */
  apps: UserApp[];
  /** The passkeys the user enrolled (a second factor). */
  passkeys: UserPasskey[];
}
