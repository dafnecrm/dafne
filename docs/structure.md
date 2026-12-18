[← Index](README.md)

# Monorepo structure

```
dafne/
├── apps/                 what runs or is deployed
│   ├── auth/             sign-in, users, app access (shared by every app)
│   ├── sales/            the sales app's projects, by area as the libs
│   │   ├── api/          its NestJS API (@dafne/sales-api)
│   │   ├── tasks/        its scheduled tasks (@dafne/sales-tasks)
│   │   └── web/          its Next.js frontend (@dafne/sales-web)
│   └── site/             the documentation site (these pages, on GitHub Pages)
├── packages/             what is shared or published
│   ├── backend/<area>/*  Nest libs of the backend (@dafne/backend-*), by area
│   ├── frontend/<area>/* libs of the frontend (@dafne/frontend-*), by area
│   ├── contracts/        API schemas and response types (backend ↔ frontend)
│   ├── auth-options/     Better Auth options shared by backend and frontend
│   └── cli/              the dafne CLI and its Nx generators
├── tools/                repo scripts (project boundaries)
├── docs/                 this documentation
├── nx.json               Nx caching, inputs, plugin
├── pnpm-workspace.yaml   workspace folders and the version catalog
├── tsconfig.base.json    shared TypeScript options
└── tsconfig.json         root project references
```

**`apps/` holds what runs or deploys, `packages/` what is shared.** Every
folder with a `package.json` is a workspace package and an Nx project (see
[Build system](nx.md)).

**A scenario's apps are grouped by area**, like the libs:
`apps/<area>/<app>`, the folder being the package's name without its area
(`@dafne/sales-api` in `apps/sales/api`, `@dafne/billing-web` in
`apps/billing/web`). The shared sign-in is the `auth` area, `apps/auth/api`
and `apps/auth/web`; `apps/site`, in no area, stays at the top. Commands and the CLI's `--app` name an
app by its package (`pnpm nx build @dafne/sales-api`, `--app sales-api`), never
by its folder.

## Projects

Each project has one scope tag (see [Project boundaries](boundaries.md)).

### Apps

| Package          | Folder          | Scope   | Role                                                                                   |
| ---------------- | --------------- | ------- | -------------------------------------------------------------------------------------- |
| `@dafne/auth-api`    | `apps/auth/api`     | backend | Sign-in (Better Auth), users, app access, on the `auth` schema. Shared by every app: see [The auth app](auth.md). |
| `@dafne/auth-web`    | `apps/auth/web`     | frontend | The sign-in pages and the account, shared by every app: see [Central sign-in](auth-sign-in.md#central-sign-in). |
| `@dafne/sales-api` | `apps/sales/api` | backend  | The sales app's NestJS API: composes the backend libs, on the `sales` schema: see [The sales app](sales.md). |
| `@dafne/sales-tasks` | `apps/sales/tasks` | backend | The sales app's scheduled tasks: BullMQ worker, schedules and admin API, on the `tasks` schema: see [Sales tasks](sales-tasks.md). |
| `@dafne/sales-web` | `apps/sales/web` | frontend | The sales app's Next.js frontend: talks to the APIs over HTTP.                         |
| `@dafne/site` | `apps/site` | docs | The documentation site: these pages (`docs/*.md`) with Astro Starlight, published on GitHub Pages: see [CI and contributing](contributing.md#the-documentation-site). |

### Backend libs (`packages/backend/<area>/*`)

The backend libs are grouped by **area**, a folder with its own tag
(`area:<area>`) and, for most, its own database schema. An area depends
only on the ones before it (see [Project boundaries](boundaries.md#backend-areas)):

| Area            | Schema          | What                                                             |
| --------------- | --------------- | ---------------------------------------------------------------- |
| `platform`      | `changelog`     | Infrastructure every area uses: CRUD, state machines, change log, logging, telemetry, migrations, the database connection |
| `auth`          | `auth`          | Users, groups, sessions, app access and the groups' permissions   |
| `tasks`         | `tasks`         | Scheduled tasks                                                   |
| `notifications` | `notifications` | Emails and their templates ([Notifications](notifications.md))  |
| `core`          | `core`          | Data every scenario shares: customers, products, units, countries… |
| `sales`         | `sales`         | The sales scenario: quotations, sales orders, invoices            |

Package names don't carry the area (`@dafne/backend-customers` is in
`packages/backend/core/customers`). Each area with tables has a schema
package, `@dafne/backend-database-<area>` (`"dafne": { "schema": … }`),
with its tables, their relations, its migrations and its `Database` type.

**platform**

| Package                        | Role                                                                                                |
| ------------------------------ | --------------------------------------------------------------------------------------------------- |
| `@dafne/backend-database`      | The connection (`DatabaseModule.forRoot({ relations })`, once per app), `DatabaseOf`, `mergeRelations`, the translated labels' helpers |
| `@dafne/backend-database-changelog` | The `changelog` schema: the change log table (partitioned by resource), migrations written by hand |
| `@dafne/backend-migrator`      | Applies the migrations of every schema in one order; generates them                                |
| `@dafne/backend-common`        | `ZodValidationPipe`, translated errors (`I18nExceptionFilter`), i18n helpers                        |
| `@dafne/backend-crud`          | The interface every CRUD resource implements (`CrudController`, `CrudService`, `Actor`) and its write hooks (`CrudHooksModule.forFeature`) |
| `@dafne/backend-fsm`           | State machines for a record's status (`FsmModule.forFeature`, `@InjectStateMachine()`): guards, pre/post hooks (per transition, or of every transition), one transaction |
| `@dafne/backend-changelog`     | Change log of CRUD resources (`ChangelogModule.forFeature`, `changelogTransitionHook`, `ChangelogService`) |
| `@dafne/backend-logger`        | pino for the APIs (`LoggerModule.forRoot({ app })`, `useAppLogger`): console, rotated files, redaction: see [Observability](observability.md) |
| `@dafne/backend-telemetry`     | OpenTelemetry for the APIs (`startTelemetry`, loaded with `node --import`): traces, metrics, logs to Grafana |

**auth**

| Package                        | Role                                                                                                |
| ------------------------------ | --------------------------------------------------------------------------------------------------- |
| `@dafne/backend-database-auth` | The `auth` schema: Better Auth tables, `app_access`, user groups and their permissions (by app), migrations |
| `@dafne/backend-auth`          | Better Auth in Nest (`AuthModule`), used only by `apps/auth/api`                                        |
| `@dafne/backend-session`       | Session guard for the apps' APIs (`SessionModule.forRoot({ app })`, `@Session()`, `@Roles()`)        |
| `@dafne/backend-users`, `-user-groups` | Users and groups APIs                                                                       |
| `@dafne/backend-permissions`   | What a user may do (CASL), from their groups' permissions for the app (`@Can()`)                    |

**tasks, notifications**

| Package                        | Role                                                                                                |
| ------------------------------ | --------------------------------------------------------------------------------------------------- |
| `@dafne/backend-database-tasks` | The `tasks` schema: task settings, runs and their logs, migrations |
| `@dafne/backend-tasks`         | Scheduled tasks (BullMQ): `@Task` handlers, `TasksModule` (worker, schedules, admin API), `TasksClient` to start them from any backend |
| `@dafne/backend-database-notifications` | The `notifications` schema: the emails enqueued, by key, and their outcome, migrations |
| `@dafne/backend-notifications` | Emails (Resend) through a BullMQ queue: `EmailsClient` (any backend), `EmailsWorker` (`apps/sales/tasks`), the email templates' API ([Notifications](notifications.md)) |

**core**

| Package                        | Role                                                                                                |
| ------------------------------ | --------------------------------------------------------------------------------------------------- |
| `@dafne/backend-database-core` | The `core` schema: customers, products, units, countries, payment terms, document templates, activities, the assistant's settings; `scope.ts` (data scope), the labels' helpers |
| `@dafne/backend-customers`, `-products`, `-uom`, `-activities` | Feature libs (module, controller, service) |
| `@dafne/backend-geo`           | Place search and countries                                                                          |
| `@dafne/backend-documents`     | PDFs from the Word templates admins upload (docxtemplater, Gotenberg): see [Documents](documents.md) |
| `@dafne/backend-assistant`     | The AI assistant: providers, models, agents, chats; its tools come from toolkits (`AssistantToolsModule.forFeature`): see [Assistant](assistant.md) |

**sales**

| Package                        | Role                                                                                                |
| ------------------------------ | --------------------------------------------------------------------------------------------------- |
| `@dafne/backend-database-sales` | The `sales` schema: sales order types, quotations, sales orders, invoices; re-exports the core package, and its `relations` hold the core and auth tables too |
| `@dafne/backend-sales-order-types` | Sales order types (translated descriptions)                                                     |
| `@dafne/backend-sales-orders`  | Sales orders; `/items`: the hooks a document with items shares (draft-only updates, logged items)   |
| `@dafne/backend-quotations`    | Quotations (accepting one creates its sales order); `/tasks`: the expiry task, for `apps/sales/tasks` |
| `@dafne/backend-invoices`      | Invoices                                                                                            |
| `@dafne/backend-dashboard`     | The dashboard's figures                                                                             |
| `@dafne/backend-assistant-sales` | The assistant's sales tools (quotations, orders, invoices), a toolkit                             |

### Frontend libs (`packages/frontend/<area>/*`)

They ship TypeScript sources, compiled by Next. They are in the backend's
areas, with the same rules ([Project boundaries](boundaries.md)):

| Area            | Libs                                                                                       |
| --------------- | ------------------------------------------------------------------------------------------ |
| `platform`      | `ui`, `api`, `forms`, `data-table`, `logger`, `changelog`                                  |
| `auth`          | `auth`, `users`, `user-groups`, `permissions`                                              |
| `tasks`         | `tasks`                                                                                    |
| `notifications` | `notifications`                                                                            |
| `core`          | `customers`, `products`, `geo`, `documents`, `activities`, `assistant`, `payment-terms`    |
| `sales`         | `sales-orders`, `quotations`, `sales-order-types`, `invoices`                              |

Some of them:

| Package                      | Role                                                                    |
| ---------------------------- | ----------------------------------------------------------------------- |
| `@dafne/frontend-api`        | Server-side calls to the APIs: `backendFetch`, `authFetch`, `tasksFetch`, `BackendError` |
| `@dafne/frontend-tasks`      | Admin pages of the scheduled tasks: list, settings, runs, logs          |
| `@dafne/frontend-auth`       | Better Auth client, server session helpers, auth error messages        |
| `@dafne/frontend-ui`         | Design system: shadcn components (Base UI), dates, theme               |
| `@dafne/frontend-forms`      | Form building blocks (TanStack Form): fields, contexts, schema helpers |
| `@dafne/frontend-data-table` | Server-side data tables: config, URL state, `DataTable`                 |
| `@dafne/frontend-logger`     | `createLogger` on the server and in the browser, `<Telemetry />` (Grafana Faro): see [Observability](observability.md) |

### Shared and tooling

| Package                | Scope   | Role                                                                     |
| ---------------------- | ------- | ------------------------------------------------------------------------ |
| `@dafne/contracts`     | shared  | Zod request schemas, response types, validation messages (en, it): see [Contracts](contracts.md) |
| `@dafne/auth-options`  | shared  | Better Auth options without database or environment (user fields, plugins) |
| `@dafne/cli`           | tooling | The `dafne` command and the Nx generators ([CLI](cli.md))                |

## Dependencies and versions

- Folders in the workspace: `apps/*`, `apps/*/*`, `packages/*`, `packages/backend/*/*`,
  `packages/frontend/*/*` (`pnpm-workspace.yaml`).
- **Workspace packages** are referenced as `"workspace:*"`.
- **Versions shared by several projects** live in the `catalog:` of
  `pnpm-workspace.yaml` and are referenced as `"zod": "catalog:"`. One
  place to bump React, Nest, Drizzle, Zod, TypeScript…
- Each project lists its own dependencies in its `package.json`. A backend
  app also lists the runtime dependencies of its libs (see
  [Build system](nx.md#packages-that-ship-sources)).

## Documentation inside the projects

Each project has a `README.md` (what it is, how to use it) and, often, a
`CLAUDE.md` (the rules to follow when changing it).

## See also

- [Build system (Nx)](nx.md)
- [Project boundaries](boundaries.md)
- [Architecture](architecture.md)
