/*
 * The URLs and the name of the app, from its environment. No Next import, so
 * the proxy (proxy.ts, the middleware bundle) can read them too: ./server
 * pulls in next-intl/server, which the middleware can't load.
 */

/** Base URL of the app's Nest API (e.g. apps/sales/api). */
export const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:3001";

/** Base URL of the app's scheduled tasks (e.g. apps/sales/tasks: /tasks, for admins). */
export const TASKS_URL = process.env.TASKS_URL ?? "http://localhost:3002";

/** Base URL of apps/auth/api: sign-in (Better Auth) and users, shared by the apps. */
export const AUTH_URL = process.env.AUTH_URL ?? "http://localhost:3000";

/**
 * Public URL of apps/auth/web, the sign-in pages and the account, shared by
 * the apps: they send signed-out users to its /sign-in, with the page to
 * come back to (`signInUrl`, @dafne/frontend-auth).
 */
export const AUTH_WEB_URL = process.env.AUTH_WEB_URL ?? "https://auth.dafne.localhost";

/**
 * Public URL of this app. Sent as the `Origin` header so Better Auth's CSRF
 * check accepts requests that carry the session cookie. It must be one of
 * apps/auth/api's AUTH_ALLOWED_HOSTS (or TRUSTED_ORIGINS). The default is the
 * CRM's host under `dafne dev`.
 */
export const APP_URL = process.env.APP_URL ?? "https://sales-web.dafne.localhost";

/**
 * The apps' parent domain (e.g. cliente.it, or dafne.localhost), as
 * COOKIE_DOMAIN of apps/auth/api: the language cookie (NEXT_LOCALE) is set
 * there, so every app under it shares the language. Empty: this host only.
 */
export const COOKIE_DOMAIN = process.env.COOKIE_DOMAIN || undefined;

/**
 * This app's name in app_access (apps/auth/api), e.g. sales or hr: only its
 * users get in (requireUser), and a user created here can use only it.
 * Sent as the `x-dafne-app` header; empty (APP_NAME=) for a frontend of no
 * app (apps/auth/web), which then sends none.
 */
export const APP_NAME = process.env.APP_NAME ?? "sales";

/**
 * The apps' APIs by their name in app_access (APP_API_URLS:
 * `sales=http://localhost:3001,hr=http://localhost:3011`), for a frontend
 * serving every app (apps/auth/web: each app's part of the user groups'
 * permissions). An app's own frontend uses BACKEND_URL.
 */
export const APP_API_URLS: Readonly<Record<string, string>> = parseAppUrls(process.env.APP_API_URLS ?? "");

/**
 * Every app's public URL by its name in app_access (APP_URLS:
 * `sales=https://sales-web.dafne.localhost,hr=https://hr-web.cliente.it`):
 * the user's apps on auth-web's home and in the user menu's app switcher.
 * An app missing here isn't listed. Read at request time.
 */
export const APP_URLS: Readonly<Record<string, string>> = parseAppUrls(
  process.env.APP_URLS ?? "sales=https://sales-web.dafne.localhost",
);

/** `name=URL` pairs, comma-separated; entries without both, or not http(s), are left out. */
export function parseAppUrls(value: string): Record<string, string> {
  return Object.fromEntries(
    value
      .split(",")
      .map((entry) => entry.split("=").map((part) => part.trim()))
      .filter(([name, url]) => name && url && /^https?:\/\//.test(url))
      .map(([name, url]) => [name, url.replace(/\/+$/, "")]),
  );
}
