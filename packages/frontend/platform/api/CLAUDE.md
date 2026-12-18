# @dafne/frontend-api

Calls the Nest API (`apps/sales/api`) from the frontend's server. Ships
TypeScript sources, compiled by Next. Relative imports end in `.ts`.

- `.`: `BackendError` (status, message and the error's `body`, with `messageKey`, the contract key of the message when it is one) and `errorMessage`; no Next imports,
  safe in client code.
- `./server`: `backendFetch(path, init)` (and `authFetch`, the same for
  `apps/auth/api`: `AUTH_URL`; `appFetch(app, …)` for another app's API,
  by its name in `APP_API_URLS`, e.g. from `apps/auth/web`) (forwards the browser's cookies,
  sends `Origin: APP_URL` for Better Auth's CSRF check, `x-dafne-app:
  APP_NAME` unless empty, and the user's language as `Accept-Language`,
  throws `BackendError`), `BACKEND_URL`,
  `APP_URL`, `AUTH_WEB_URL` (apps/auth/web, the central sign-in),
  `APP_URLS` (every app's public URL by name, for the user's apps) (env,
  with local defaults).
- `./env`: the same constants (`BACKEND_URL`, `AUTH_URL`, `APP_URL`,
  `AUTH_WEB_URL`, `APP_NAME`…) with no Next import, for the apps'
  `proxy.ts`: `./server` imports `next-intl/server`, which the middleware
  bundle can't load (its build fails).
- Response types are not here: they come from `@dafne/contracts`.
