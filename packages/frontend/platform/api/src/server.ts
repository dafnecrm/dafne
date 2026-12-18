import { getLocale } from "next-intl/server";
import { headers } from "next/headers";
import { connection } from "next/server";
import { APP_NAME, APP_URL, AUTH_URL, BACKEND_URL, TASKS_URL } from "./env.ts";
import { BackendError, errorMessage, type BackendErrorBody } from "./errors.ts";

export { BackendError } from "./errors.ts";

// Also from ./env (no Next import), for the proxy.
export {
  APP_NAME,
  APP_URL,
  AUTH_URL,
  AUTH_WEB_URL,
  BACKEND_URL,
  TASKS_URL,
} from "./env.ts";

/**
 * Calls the app's API from the server, forwarding the browser's cookies and
 * the user's language.
 * Throws a BackendError when the response is not ok.
 */
export function backendFetch(path: string, init: RequestInit = {}) {
  return fetchFrom(BACKEND_URL, path, init);
}

/** Like backendFetch, for apps/auth/api (e.g. the users: /users). */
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
