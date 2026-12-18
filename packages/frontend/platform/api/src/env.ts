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
 * This app's name in app_access (apps/auth/api), e.g. sales or hr: only its
 * users get in (requireUser), and a user created here can use only it.
 * Sent as the `x-dafne-app` header.
 */
export const APP_NAME = process.env.APP_NAME ?? "sales";
