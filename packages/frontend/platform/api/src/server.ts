import { getLocale } from "next-intl/server";
import { headers } from "next/headers";
import { connection } from "next/server";
import { BackendError, errorMessage, type BackendErrorBody } from "./errors.ts";

export { BackendError } from "./errors.ts";

/** Base URL of the app's Nest API (e.g. apps/sales/api). */
export const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:3001";

/** Base URL of the app's scheduled tasks (e.g. apps/sales/tasks: /tasks, for admins). */
export const TASKS_URL = process.env.TASKS_URL ?? "http://localhost:3002";

/** Base URL of apps/auth: sign-in (Better Auth) and users, shared by the apps. */
export const AUTH_URL = process.env.AUTH_URL ?? "http://localhost:3000";

/**
 * Public URL of this app. Sent as the `Origin` header so Better Auth's CSRF
 * check accepts requests that carry the session cookie. It must be one of
 * apps/auth's AUTH_ALLOWED_HOSTS (or TRUSTED_ORIGINS). The default is the
 * CRM's host under `dafne dev`.
 */
export const APP_URL = process.env.APP_URL ?? "https://sales-web.dafne.localhost";

/**
 * This app's name in app_access (apps/auth), e.g. sales or hr: only its
 * users get in (requireUser), and a user created here can use only it.
 * Sent as the `x-dafne-app` header.
 */
export const APP_NAME = process.env.APP_NAME ?? "sales";

/**
 * Calls the app's API from the server, forwarding the browser's cookies and
 * the user's language.
 * Throws a BackendError when the response is not ok.
 */
export function backendFetch(path: string, init: RequestInit = {}) {
  return fetchFrom(BACKEND_URL, path, init);
}

/** Like backendFetch, for apps/auth (e.g. the users: /users). */
export function authFetch(path: string, init: RequestInit = {}) {
  return fetchFrom(AUTH_URL, path, init);
}

/** Like backendFetch, for the app's scheduled tasks (e.g. /tasks). */
export function tasksFetch(path: string, init: RequestInit = {}) {
  return fetchFrom(TASKS_URL, path, init);
}

async function fetchFrom(baseUrl: string, path: string, init: RequestInit) {
  // Request time only: a call may start outside any Suspense boundary (the
  // layout's loadMyPermissions()), and the fetch reads the clock, which Next
  // refuses while prerendering (headers() isn't enough).
  await connection();
  const requestHeaders = new Headers(init.headers);
  const cookie = (await headers()).get("cookie");
  if (cookie) {
    requestHeaders.set("cookie", cookie);
  }
  requestHeaders.set("origin", APP_URL);
  requestHeaders.set("x-dafne-app", APP_NAME);
  // The backend answers errors in this language.
  requestHeaders.set("accept-language", await getLocale());
  // JSON unless said otherwise; FormData sets its own (multipart, with its boundary).
  if (init.body && !(init.body instanceof FormData) && !requestHeaders.has("content-type")) {
    requestHeaders.set("content-type", "application/json");
  }

  const res = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: requestHeaders,
    cache: "no-store",
  });

  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as BackendErrorBody;
    throw new BackendError(res.status, errorMessage(body, res.statusText), body);
  }

  return res;
}
