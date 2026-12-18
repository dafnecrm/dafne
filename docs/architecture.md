[← Index](README.md)

# Architecture

Dafne is a family of apps that share sign-in and users. Each app has a
frontend (Next.js), an API (NestJS) and its own schema in the Postgres
database. One area, `auth`, handles sign-in for all of them: its API,
`apps/auth/api`, and its pages, `apps/auth/web`.

```
browser ──► auth-web (sign-in, account) ──/api/auth/*──► apps/auth/api ──► auth schema
   │            ▲ signed out: /sign-in?redirect=…            ▲
   └──────► sales-web ──/api/auth/*───────────────────────────┘
                    └─ data ───────► sales-api ──► sales, core schemas (FK → auth.user)
                                       └─ session? ─► apps/auth/api
```

## Shared sign-in: `apps/auth/api`

One app, [`apps/auth/api`](auth.md), runs [Better Auth](https://www.better-auth.com)
for every app, on the `auth` schema, and serves the users, the app access
and the user groups. Its pages are one frontend of their own,
`apps/auth/web`: the apps send signed-out users there and get them back
([Central sign-in](auth-sign-in.md#central-sign-in)). The frontends proxy
`/api/auth/*` to it, so the session cookie is theirs (shared by the apps
under `COOKIE_DOMAIN`); the
apps' APIs never run Better Auth, they check sessions with
`@dafne/backend-session`. Details, under Apps › Auth:

| Page | What |
| ---- | ---- |
| [Sign-in and sessions](auth-sign-in.md) | Email and password, verification, cookies, what the session carries, the options shared with the frontend |
| [Sessions in the apps' APIs](auth-sessions.md) | `SessionModule.forRoot({ app })`, the guard, the decorators, `currentUser()` |
| [Users and roles](auth-users.md) | Roles, super-admins, app access, the users' API |
| [User groups](auth-user-groups.md) | Groups, the all-users group, members |
| [Permissions](auth-permissions.md) | The catalog, the groups' permissions by app, `@Can` and `<Can>` |
| [Data scope](auth-data-scope.md) | Which records a user sees: `OWN_DATA_ROLES`, `ownDataUserId()`, `scope.ts` |

## Frontend ↔ backend: API contracts

The frontend calls the APIs from its server (`backendFetch`, `authFetch`),
and both sides share **`@dafne/contracts`**: request schemas (Zod),
response types and message keys, so they can't drift. Details:
[API contracts](contracts.md).

## CRUD resources: one interface

Every CRUD resource has the same controller and service methods (`list |
get | create | update | delete`, `@dafne/backend-crud`), lists answering
`Page<T>`, and runs its writes through `CrudHooks`: one transaction with
pre hooks, the write, post hooks, then after-commit hooks, which any lib
can add to with `CrudHooksModule.forFeature`. Details:
[CRUD resources](crud.md).

## Change log

A resource's creates, updates, deletes and status changes are recorded in
the `changelog` schema, in the write's transaction, once its module turns
it on (`ChangelogModule.forFeature`, `dafne g backend-changelog`).
Details: [Change log](changelog.md).

## Adding an app

A new app has the same shape as sales: an API and a tasks app that check
sessions with `SessionModule.forRoot({ app: '<name>' })`, a frontend that
proxies `/api/auth` to `apps/auth/api`, and an area of its own
(`packages/backend/<name>`, `packages/frontend/<name>`) with its schema
`<name>`. It reuses the `core` libs (customers, products…), never another
app's ([Project boundaries](boundaries.md#backend-areas)). The steps, CLI
commands and what to wire by hand: [Apps](apps.md#adding-an-app).

## See also

- [Databases and migrations](databases.md)
- [Project boundaries](boundaries.md)
- [Getting started](getting-started.md)
