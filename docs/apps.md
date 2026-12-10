[← Index](README.md)

# Introduction

Dafne is a family of apps, one per business **scenario** (sales is the
first), plus the [auth app](auth.md), the sign-in they all share. The Platform pages describe how every app is built (databases,
contracts, CRUD resources, state machines, the change log), the Features
pages what they all share (pricing, documents, notifications, scheduled
tasks, the AI assistant). The pages of this section describe what a
given app adds on top of them.

## What an app is made of

An app is a set of projects named after its scenario, all on the shared
platform:

| Part | Sales | What |
| ---- | ----- | ---- |
| An API | `apps/sales-api` | NestJS: composes the backend libs, checks sessions with `SessionModule.forRoot({ app: '<name>' })`, connects with `DatabaseModule.forRoot({ relations })` |
| A tasks app | `apps/sales-tasks` | NestJS: runs its [scheduled tasks](tasks.md) and sends the emails; `SessionModule.forRoot({ app: '<name>' })` too, for its admins' API |
| A frontend | `apps/sales-web` | Next.js: talks to its API and tasks app over HTTP, proxies sign-in to `apps/auth` |
| An area | `packages/backend/sales/*`, `packages/frontend/sales/*` | Its libs, which may use platform, auth, tasks, notifications and core ([Project boundaries](boundaries.md#backend-areas)) |
| A schema | `sales` (`@dafne/backend-database-sales`) | Its tables; what every app shares lives in `core` ([Databases](databases.md)) |

**The app's name** (`sales`) is the `app` of `SessionModule.forRoot({ app:
'<name>' })`, and names it everywhere: its rows in `app_access` (who may
use it, with which role: `user.apps`, e.g. `{ sales: "admin" }`), its
users' role in it (`@Roles`), its groups' permissions
(`auth.user_group_permission.app`), `DEFAULT_APPS`
([App access](auth-users.md#app-access), [Sessions in the apps' APIs](auth-sessions.md)).

## How an app plugs into the features

The shared features know nothing of the apps. An app adds to them through
registries, from libs of its own area, and gets only what it imports:

| Feature | What the app adds | Sales |
| ---------------- | ----------------- | ----- |
| [Scheduled tasks](tasks.md) | Tasks-only modules (`./tasks` entries) imported by its tasks app | [Sales tasks](sales-tasks.md) |
| [Pricing](pricing.md) | Its own dimensions (`PricingModule.forFeature`) and when its documents are priced | [Sales pricing](sales-pricing.md) |
| [The AI assistant](assistant.md) | A toolkit with its tools (`AssistantToolsModule.forFeature`) | [Sales assistant](sales-assistant.md) |
| [Documents](documents.md) | Its resources' document sources (`@DocumentSourceFor`) | [Sales documents](sales-documents.md) |
| [Notifications](notifications.md) | Its email events and their senders | [Sales notifications](sales-notifications.md) |
| [Data scope](auth-data-scope.md) | Which roles are scoped, which records | [Sales data scope](sales-data-scope.md) |
| CRUD resources | Hooks on core's resources (`CrudHooksModule.forFeature`) | — |

## Adding an app

For an app `<name>` (e.g. `billing`): the CLI writes each part, a few
lines are wired by hand.

1. **The area and its schema**: `dafne g backend-area <name>` writes
   `packages/backend/<name>`, its boundary rule (`tools/boundaries.mjs`)
   and its schema package `@dafne/backend-database-<name>` (schema
   `<name>`, merging core's relations)
   ([CLI](cli.md#g-backend-area)).
2. **The API**: `dafne g backend-app <name>-api --port <port>` writes a
   NestJS app with logging, translated errors and migrations on startup,
   but **no sign-in**: add to its root module, with
   `@dafne/backend-session` (and `@dafne/backend-permissions`) in its
   `package.json`:

   ```ts
   imports: [
     // …ConfigModule, LoggerModule from the template
     // The cache the apps share (Redis, REDIS_URL): permissions drop at once.
     CacheModule.registerAsync({ … }), // as in apps/sales-api
     // Each request's session, from apps/auth (AUTH_URL): 401 without one,
     // 403 for a user without '<name>' in app_access.
     SessionModule.forRoot({ app: '<name>' }),
     PermissionsModule,
   ],
   providers: [
     // …I18nExceptionFilter, PostgresErrorInterceptor from the template
     { provide: APP_INTERCEPTOR, useClass: LocaleInterceptor },
     { provide: APP_INTERCEPTOR, useClass: CurrentUserInterceptor },
   ],
   ```

   and `AUTH_URL`, `REDIS_URL` to its `.env.example`.
   `DatabaseModule.forRoot({ relations })` comes with its first lib that
   has tables ([Sessions in the apps' APIs](auth-sessions.md),
   [CLI](cli.md#g-backend-app)).
3. **Its libs and resources**: `dafne g backend-lib <lib> --area <name>
   --app <name>-api`, `dafne g backend-resource <resource> --area <name>
   --app <name>-api` (and `--area core` for what every app shares).
4. **The frontend**: `dafne g frontend-app <name>-web --port <port>
   --backend-url <the API's URL>` writes a Next.js app with sign-in
   through `apps/auth`; its host goes in `AUTH_ALLOWED_HOSTS` of
   `apps/auth`. Its pages: `dafne g frontend-resource <resource> --app
   <name>-web` ([CLI](cli.md#g-frontend-app)).
5. **A tasks app**, if it has scheduled tasks or sends emails: `dafne g
   backend-app <name>-tasks`, with `TasksModule`, `EmailsWorkerModule`,
   the libs' `./tasks` modules, and `SessionModule.forRoot({ app: '<name>'
   })` for its admins (see [Sales tasks](sales-tasks.md)). The tasks'
   queue name is still fixed (`TASKS_QUEUE = 'sales-tasks'` in
   `@dafne/backend-tasks`): make it configurable before a second tasks
   app shares the Redis.
6. **Who may use it**: users need a `<name>` row in `app_access`; add
   `<name>` to `DEFAULT_APPS` (`apps/auth`) for new users. Its admins are
   `admin` there (or global admins).
7. **Production**: a database role of its own, `dafne_<name>`, with the
   grants of [The sales app](sales.md#database-role) for its schema.
8. **Its docs**: a subsection of this section, with an overview page and
   one for each feature it plugs into.

## The apps

| App | Pages |
| --- | ----- |
| [Auth](auth.md) (shared by every app) | [Sign-in and sessions](auth-sign-in.md), [users and roles](auth-users.md), [user groups](auth-user-groups.md), [sessions](auth-sessions.md), [permissions](auth-permissions.md), [data scope](auth-data-scope.md) |
| [Sales](sales.md) | [Quotations](sales-quotations.md), [sales orders](sales-orders.md), [invoices](sales-invoices.md), [data scope](sales-data-scope.md), [pricing](sales-pricing.md), [documents](sales-documents.md), [notifications](sales-notifications.md), [tasks](sales-tasks.md), [assistant](sales-assistant.md) |
