// Shared by the browser and the server. Runtime code per side lives in
// "./client" (browser client, hooks) and "./server" (next/headers).
export { LOCALE_COOKIE, SESSION_COOKIES, localeCookie, localeCookieWrites } from "./cookies.ts";
export {
  REDIRECT_PARAM,
  accountUrl,
  authWebUrl,
  isAllowedRedirect,
  parseHosts,
  passwordUrl,
  signInUrl,
} from "./redirect.ts";
export { authErrorField, authErrorKey, type AuthError, type AuthErrorKey } from "./errors.ts";
export type { Session, User } from "./client.ts";

import { isGlobalAdmin, isSuperAdmin as isSuperAdminRole } from "@dafne/contracts";
import type { User } from "./client.ts";

/** Admin or super-admin: every admin permission. */
export const isAdmin = (user: User | null) => isGlobalAdmin(user?.role);

/** Super-admin only: settings above admin's (e.g. the AI assistant's). */
export const isSuperAdmin = (user: User | null) => isSuperAdminRole(user?.role);

/**
 * The apps the user can use, with their role in each (app_access): the
 * session carries them (apps/auth/api's customSession), not Better Auth's type.
 */
export const userApps = (user: User | null): Record<string, string> =>
  (user as { apps?: Record<string, string> } | null)?.apps ?? {};

/** Whether the user can use `app`: theirs in app_access, or a global admin. */
export const canUseApp = (user: User | null, app: string) =>
  isAdmin(user) || Boolean(userApps(user)[app]);

/** An app the user can switch to: its name in app_access and its public URL. */
export interface AppLink {
  name: string;
  url: string;
}

/**
 * The apps the user can use that have a URL (`urls`, APP_URLS of
 * `@dafne/frontend-api`), in the order of `urls`: every one for a global
 * admin. For auth-web's home and the user menu's app switcher.
 */
export const userAppLinks = (user: User | null, urls: Readonly<Record<string, string>>): AppLink[] =>
  Object.entries(urls)
    .filter(([name]) => canUseApp(user, name))
    .map(([name, url]) => ({ name, url }));
