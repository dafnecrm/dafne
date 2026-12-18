# dafne

Monorepo (pnpm workspaces + Nx) of the Dafne CRM. The documentation of the
monorepo (structure, platform, CLI) is in `docs/` (index: `docs/README.md`):
keep it in line when these rules change. Each project has its own
`CLAUDE.md` with its rules:

| Folder               | Package            | What                                              |
| -------------------- | ------------------ | ------------------------------------------------- |
| `apps/sales/api`           | `@dafne/sales-api`       | NestJS API of the sales app                            |
| `apps/sales/tasks`         | `@dafne/sales-tasks`     | Scheduled tasks of the sales app (BullMQ worker, admin API) |
| `packages/backend/<area>/*` | `@dafne/backend-*` | The backend's Nest libs, by area: `platform`, `auth`, `tasks`, `notifications`, `core`, `sales` |
| `apps/sales/web`      | `@dafne/sales-web`  | Next.js app                                       |
| `apps/site`          | `@dafne/site`      | Documentation site (Astro Starlight, `docs/*.md`), on GitHub Pages |
| `packages/frontend/<area>/*` | `@dafne/frontend-*` | The frontend's libs, by area as the backend's (auth, customers, sales-orders…), TypeScript sources compiled by Next |
| `packages/contracts` | `@dafne/contracts` | API schemas (Zod) and response types, shared      |
| `packages/auth-options` | `@dafne/auth-options` | Better Auth options (no Nest, no DB), shared |
| `apps/auth/api`      | `@dafne/auth-api`  | Sign-in (Better Auth), users and app access, shared by every app |
| `apps/auth/web`      | `@dafne/auth-web`  | Next.js app of the sign-in pages and the account, shared by every app (`https://auth.dafne.localhost`) |
| `packages/cli`       | `@dafne/cli`       | `dafne`: Nx generators (backend, frontend libs) and task runner |

`apps/` holds what runs or deploys, `packages/` what is shared or published.
A scenario's apps are grouped by area, like the libs: `apps/<area>/<app>`,
the folder dropping the area from the package's name (`@dafne/sales-api` in
`apps/sales/api`); the shared sign-in is the `auth` area (`apps/auth/api`,
`apps/auth/web`), and `apps/site`, in no area, stays at the top. The CLI's `--app` takes the name (`sales-api`), not the folder.

## Commands (from the root)

- `pnpm install`: installs every project (one `pnpm-lock.yaml`, here).
- PostgreSQL 18, Redis, Gotenberg (DOCX to PDF) and the Grafana stack
  (`otel`: Grafana at `otel.dafne.localhost:3200`, OTLP on `:4318`;
  `alloy`: the browser's Faro, `faro.dafne.localhost:12347`, its UI on `:12345`) for
  development are in `compose.yaml`, at `db.dafne.localhost:5432`,
  `redis.dafne.localhost:6379` and `gotenberg.dafne.localhost:3100`: `pnpm dafne
  dev` starts them (`--no-services` not; the Grafana stack, the compose
  profile `telemetry`, only with `--telemetry` or `DAFNE_TELEMETRY=true`:
  otherwise the apps log to the console only), `pnpm dafne services up | down |
  status | logs` handles them alone.
- `pnpm build | test | lint | typecheck`: `nx run-many` over all projects.
- `pnpm affected`: lint, typecheck, test and build only what changed.
- `pnpm apps-check` (`tools/apps-check.mjs`): every app's HTTP port
  (`PORT` of its `.env`, else `dafne.dev.port`) and `DATABASE_URL`
  (password masked), the frontends' backend URLs (`BACKEND_URL`,
  `AUTH_URL`…) with the app each reaches, and the ports two apps, or an
  app and a `compose.yaml` service, both claim (exit 1, also on a URL
  that reaches no app).
- `pnpm nx <target> <project>`, e.g. `pnpm nx test @dafne/sales-api`.
- `pnpm dafne dev` starts `@dafne/auth-api`, `@dafne/auth-web`, `@dafne/sales-api`, `@dafne/sales-tasks` and `@dafne/sales-web`
  (migrating first, with `MIGRATIONS_DATABASE_URL`), each at
  `https://<app>.dafne.localhost` (its dev proxy; the app's `dafne.dev` in
  its package.json); `pnpm dafne db
  create` creates the database and its owner, `pnpm dafne db migrate |
  generate [package]` handles the migrations (default the sales schema's).
- `pnpm dafne <command>` runs the CLI from source (e.g. `pnpm dafne dev`,
  `pnpm dafne g backend-resource invoice`).
- `pnpm dafne remove backend-db-column <table> <columns…>` removes columns
  (table, contract, service, specs, then the migration);
  `pnpm dafne sync contract <resource>` brings a contract, its service
  and specs in line with the table, `pnpm dafne sync frontend-resource
  <resource>` a resource's pages in line with its contract.

## Rules

- **Every project is a workspace package** (its own `package.json`, with
  its dependencies), no `project.json`. Targets are the `package.json`
  scripts, plus `typecheck` from the only Nx plugin, `@nx/js/typescript`
  (`tsc --build` over TypeScript project references). `nx.json` holds caching
  and inputs, the `nx` field of a `package.json` its outputs.
- **New backend libs, apps, resources, contracts, frontend apps, libs and
  pages come from the `dafne` CLI** (`dafne g <kind> <name>`, the kind being
  the generator's name: `backend-resource|backend-changelog|backend-fsm|backend-lib|backend-area|backend-app`,
  `contract`, `frontend-resource` and its parts
  `frontend-list|detail|form|actions|data|nav`, `frontend-app`,
  `frontend-lib`), which runs this workspace's own Nx generators
  (`nx g @dafne/cli:<kind>`), not `@nx/nest`'s (they write a
  `project.json`). They write the package (backend libs in an area,
  `--area`, asked) and add it to the app and to the project references. Then run `pnpm install` and `pnpm nx sync`.
  **Columns are removed with the CLI too** (`dafne remove
  backend-db-column`: table, contract, service, specs, migration), a
  contract follows its table with `dafne sync contract`, and a
  resource's pages follow its contract with `dafne sync
  frontend-resource`.
- **Project references** (`references` in the tsconfigs) follow the
  `package.json` dependencies: `pnpm nx sync` updates them, and CI fails
  when they're out of date. Shared compiler options are in
  `tsconfig.base.json`. The frontend (Next) and the CLI (TypeScript 7) keep
  their own tsconfig and `typecheck` script.
- **License**: AGPL-3.0 (`LICENSE`); every `package.json` has
  `"license": "AGPL-3.0-only"` (the CLI's templates write it).
- **Shared versions** go in the `catalog:` of `pnpm-workspace.yaml`
  (`"zod": "catalog:"`). Workspace packages are `"workspace:*"`.
- **Contracts are grouped by area** (`packages/contracts/src/<area>/<plural>.ts`,
  the areas of the libs, each with an `index.ts`; `common.ts` and
  `messages/` at the root), all exported from `@dafne/contracts`.
- **`@dafne/contracts` ships TypeScript sources** (no build): Next compiles
  it through `transpilePackages`, the backend bundles it through
  `apps/sales/api/rspack.config.js`. The frontend libs (`packages/frontend/<area>/*`)
  ship sources too: they are in the frontend's `transpilePackages` and in
  the `nx.sync.ignoredDependencies` of its `tsconfig.json` (`dafne g
  frontend-lib` adds them).
- **The app lists every runtime dependency of its libs** too: rspack
  bundles the `@dafne/*` sources, but loads npm packages from
  `apps/sales/api/node_modules` at runtime.
- **Project boundaries**: every project has one scope tag (`nx.tags`):
  `scope:frontend`, `scope:backend`, `scope:shared` (contracts,
  auth-options), `scope:tooling` (the CLIs) or `scope:docs` (the
  documentation site, `apps/site`, depending on nothing). The frontend depends only on
  frontend and shared packages, the backend on backend and shared ones,
  shared packages only on shared ones. Backend and frontend libs also
  have one area tag (`area:<area>`, their folder `packages/backend/<area>`
  or `packages/frontend/<area>`), with the same rules on both sides: platform and
  auth use each other, then tasks, notifications, core, sales, each only
  on the ones before (core never on sales; a scenario adds to core through
  registries, e.g. `CrudHooksModule.forFeature`,
  `AssistantToolsModule.forFeature`). **Only the backend reaches the
  database**: the frontend talks to it over HTTP, and never imports a
  backend package, not even for types. The rules are in
  `tools/boundaries.mjs`; ESLint (`@nx/enforce-module-boundaries`, in
  `packages/frontend/eslint.config.mjs`) and `pnpm boundaries` (the whole
  project graph, in CI) enforce them.
- **Database**: one PostgreSQL database per environment (`dafne`), one
  schema per area: `sales` (`<app>` for a new scenario), `core` (the data
  every scenario shares: customers, products, units, countries, payment
  terms, document templates, activities, price conditions, the assistant's), `auth` (users, sessions, user groups, their members and
  their permissions, by app: `user_group_permission.app`),
  `changelog` (the change log, written only by `@dafne/backend-changelog`,
  depending only on `auth`), `tasks` (the scheduled tasks' settings and runs, written
  only by `@dafne/backend-tasks`; `docs/tasks.md`), `notifications` (the
  emails enqueued and their outcome, and the email templates, written only by
  `@dafne/backend-notifications`; `docs/notifications.md`). Names are fixed. A table is
  born in the schema of the app that creates it (or in `core`, `dafne g
  backend-resource --area core`) and moves to `core` when another app must
  read it or reference it (`ALTER TABLE … SET SCHEMA`).
  Dependencies go one way: app → core → auth (foreign keys included).
  Tables are declared in their schema (`salesSchema.table`,
  `coreSchema.table`, `authDb.table`), so every query names it. Each area's
  schema package (`@dafne/backend-database-<area>`) exports its `schema`,
  `relations`, `Database`, `Transaction` and `Executor`; the sales one
  merges core's (`coreRelationParts`) and re-exports the core package.
  `@dafne/backend-database` (platform) is the connection:
  `DatabaseModule.forRoot({ relations })`, once, in the app; libs never
  import `DatabaseModule`.
  `apps/auth/api` owns `auth` (`@dafne/backend-database-auth`); the
  apps' APIs never run Better Auth, they check sessions with
  `@dafne/backend-session` (`SessionModule.forRoot({ app })`), and
  `app_access` says who can use which app. Core
  data is written only by its feature lib (e.g. `@dafne/backend-customers`),
  core migrations live in `@dafne/backend-database-core`, never in an app.
- **Migrations belong to the schema packages** (`"dafne": { "schema":
  "sales" }` in their package.json, `migrations/` next to it), not to
  the apps. `@dafne/backend-migrator` applies those of every schema in
  one order, by timestamp, each in a transaction (`pnpm dafne db
  migrate`), with `MIGRATIONS_DATABASE_URL`. An app migrates on startup
  only with `MIGRATE_ON_START=true` (`migrateOnStart` in its `main.ts`):
  its build carries the migrations of **every** schema
  (`dist/migrations`), since they run in one order. `pnpm dafne db
  generate` runs drizzle-kit. Tables of another schema are imported from
  outside `src/tables/` (`src/auth.ts`, `src/core.ts`): drizzle-kit would put every
  table its schema files export into the package's migrations.
- **CRUD resources share one interface** (`@dafne/backend-crud`): the
  controller `implements CrudController<Id, Query, List, Body, Detail>`,
  the service `CrudService<…>`, with the methods `list | get | create |
  update | delete`, and lists answer `Page<T>` (`{ items, total, limit,
  offset }`). Services take the whole `SessionUser` as `actor`
  (controllers pass `session.user`). Extra routes keep their own names.
  The CLI's templates and syncs rely on these names.
  **Writes run through `CrudHooks`** (`registry.for('<resource>', { db, load })`):
  one transaction with pre hooks, the write, post hooks, then after-commit
  hooks. Other libs add hooks with `CrudHooksModule.forFeature`, not by
  editing the resource. Who may call stays with Nest guards: its writes
  need its permissions (`@Can`, `docs/auth-permissions.md`),
  which `dafne g backend-resource` sets up (catalog, labels, `@Can`, a
  migration giving them to all users; `--no-permissions` to skip) and
  `dafne g backend-fsm` extends with `changeStatus`.
  A resource's change log is turned on in its module
  (`ChangelogModule.forFeature('<resource>', { fields })`, plus
  `changelogTransitionHook` for its state machine), with the CLI:
  `dafne g backend-changelog <resource>` (or `backend-resource
  --changelog`), `--partition` for a partition of its own. A state
  machine (`@dafne/backend-fsm`: status column, states, transition,
  `POST :id/status`) comes from `dafne g backend-fsm <resource>
  --statuses a,b,c`.
- **Data scope** (`docs/auth-data-scope.md`): users with an
  `OWN_DATA_ROLES` role (`salesrep`) see only their own sales records
  (customers, quotations, orders, invoices, activities). Their services add
  `ownDataUserId()` (`@dafne/backend-session`) and the conditions of
  `@dafne/backend-database-core`'s `scope.ts` to `list`, `get`, `update` and
  `delete`; a new sales resource does the same.
- **Translated labels** (`docs/databases.md`): a record's own columns hold
  the default language (`en`), a `<record>_translation` child table the
  others; services read them in `currentLocale()` (`Accept-Language`,
  `LocaleInterceptor`) with the helpers of `@dafne/backend-database`
  (`localized.ts`, re-exported by the schema packages), never `name` directly in lists or embeds.
- **Logs and telemetry** (`docs/observability.md`): the APIs log with
  Nest's `Logger` or pino (`@dafne/backend-logger`, `LoggerModule.forRoot({
  app })` and `useAppLogger`), and start OpenTelemetry before the app
  (`@dafne/backend-telemetry`, `src/telemetry.ts` built as
  `dist/telemetry.js`, `node --import ./dist/telemetry.js dist/main`). The
  frontend logs with `@dafne/frontend-logger` (`/server`, `/client`;
  `/telemetry` for Grafana Faro), never with Faro directly. Everything goes
  to Grafana over OTLP; off without `OTEL_EXPORTER_OTLP_ENDPOINT` /
  `FARO_URL`. Log ids, never customer data.
- **Braces on every `if`/`else`/loop body**, one-liners included
  (`curly: all`, in the oxlint and ESLint configs and the CLI's templates).
- `.nxignore` hides the CLIs' test fixtures, which look like projects.

## Workflow

- `main` only changes through pull requests. CI
  (`.github/workflows/ci.yml`) runs, in one job (`affected`, the check
  `main` requires), `nx sync:check`, `pnpm boundaries` and `nx affected
  -t lint typecheck test build` on each PR, so only the touched projects
  and their dependents. A PR that changes only documentation (`*.md`,
  `docs/`) skips the checks, and `affected` still passes.
- **CI keeps one cache**, the pnpm store, saved only on `main` (PRs
  restore it; `.github/actions/setup`). No `cache:` on `setup-node`, no
  Nx cache: the Actions cache (10 GB) would fill up and evict `main`'s
  store, so installs would miss it.
- `.github/CODEOWNERS` assigns the reviewers of each folder; a change to
  `packages/contracts` needs both the backend and the frontend owners.
