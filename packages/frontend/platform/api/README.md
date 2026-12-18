# @dafne/frontend-api

Calls the Nest API (`apps/sales/api`) from the frontend's server.

## Entry points

| Import                       | What                                                                                                                           |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `@dafne/frontend-api`        | `BackendError` (status + message), `errorMessage`. No Next imports: safe in client code.                                       |
| `@dafne/frontend-api/server` | `backendFetch(path, init)` (the app's API), `authFetch(path, init)` (`apps/auth/api`: users), `BACKEND_URL`, `AUTH_URL`, `APP_URL`, `AUTH_WEB_URL` (the central sign-in, `apps/auth/web`) |
| `@dafne/frontend-api/env` | The same URLs and `APP_NAME`, without Next imports: for `proxy.ts` (the middleware can't load `./server`) |

`backendFetch` forwards the browser's cookies, sends `Origin: APP_URL`
(Better Auth's CSRF check) and the user's language (`Accept-Language`, so
errors arrive translated), and throws a `BackendError` when the response
is not ok.

## Usage

```ts
import { backendFetch } from "@dafne/frontend-api/server";
import type { CustomerDetail } from "@/lib/customers";

const res = await backendFetch(`/customers/${id}`);
const customer: CustomerDetail = await res.json();
```

## Configuration

`BACKEND_URL` (default `http://localhost:3001`), `AUTH_URL` (default
`http://localhost:3000`) and `APP_URL` (default
`https://sales-web.dafne.localhost`, the host `dafne dev` serves; it must be
one of `apps/auth/api`'s `AUTH_ALLOWED_HOSTS` or `TRUSTED_ORIGINS`).

## Tasks

From the monorepo root:

```sh
pnpm nx test @dafne/frontend-api
pnpm nx typecheck @dafne/frontend-api
```

There is no build: `apps/sales/web` compiles the sources (`transpilePackages`
in its `next.config.ts`).
