# dafne sales-api

NestJS API, part of the Dafne monorepo (see `../../../CLAUDE.md`). This folder
is the app (`src/`: `main.ts`, `SalesApiModule`; `.env`). The
feature code lives in Nest libs, one workspace package each in
`../../../packages/backend/<lib>`, imported as `@dafne/backend-<lib>` (e.g.
`@dafne/backend-customers`). The API
contracts live in the workspace package `@dafne/contracts`
(`../../../packages/contracts`), shared with the frontend (`../frontend`).

## API contracts (shared with the frontend)

API request and response types live **only** in `@dafne/contracts`
(`../../../packages/contracts`). The backend and the frontend both import them
as `@dafne/contracts`, so the frontend never writes API types itself.

- **Requests** (bodies, query strings) are Zod schemas, e.g.
  `customerBodySchema`, `listCustomersQuerySchema`. Use `z.strictObject` so
  unknown fields are rejected. Messages are user-facing: the frontend forms
  show them too.
- **Responses** are TypeScript interfaces with dates as `Date`, e.g.
  `CustomerDetail`, `UsersList`. Service and controller methods declare them
  as return types, so the compiler checks the code against the contract.
- Shared helpers are in `contracts/src/common.ts`: `requiredText`,
  `optionalText` (blank, null or missing all become null), `pageQuery`
  (limit/offset), `SORT_DIRECTIONS`, `Json<T>` (the client-side type, dates
  as strings).
- `@dafne/contracts` holds plain Zod only, with no Nest, Node or database
  imports, because it ends up in the frontend bundle.
- Inside `packages/contracts`, relative imports end in `.ts` (`./common.ts`),
  not `.js` like the rest of the backend, because the frontend's bundler
  (Turbopack) can't map `.js` to `.ts`. `rewriteRelativeImportExtensions`
  in `tsconfig.json` allows it.
- The package ships TypeScript sources and has no build step.
  `rspack.config.js` bundles `@dafne/*` into the API, since Nest's rspack
  defaults leave everything in `node_modules` external. Its specs run in
  the package itself (`pnpm --filter @dafne/contracts test`).

## Messages (English and Italian)

User-facing messages are keys, never text: `msg('customers.name.required')`
(`packages/contracts/src/messages`), for Zod errors and for exceptions
(`new NotFoundException(msg('customers.notFound'))`). `msg` only accepts
keys of `messages/en.ts`; `it.ts` must have the same keys (typed by
`ContractMessages`). The frontend shows the same texts.

- `I18nExceptionFilter` (global, `@dafne/backend-common`) translates key messages
  (also `"path: key"`) into the request's `Accept-Language` (Italian by
  default), and re-parses validation failures so Zod's own messages are in
  that language too.
- Emails pick their language with `localeFrom(request.headers…)`.

## Validation

- Validate with `ZodValidationPipe` from `@dafne/backend-common`, per parameter:
  `@Body(new ZodValidationPipe(customerBodySchema)) body: CustomerBody`.
  The parameter type is the schema's output (`z.output`).
- There's no global ValidationPipe and no class-validator: don't add DTO
  classes.
- Errors are 400 with `message: ["path: message", ...]`.

## Adding an endpoint

1. Add the request schema and response type to
   `packages/contracts/src/<area>/<resource>.ts` (`dafne g contract`
   writes it and exports it from the area's `index.ts`).
2. Use them in the controller (pipe + return type) and in the service.
3. In the frontend, add the `Json<...>` alias (see `../frontend/CLAUDE.md`).

## Libs (`packages/backend/<area>/*`)

- Each lib is a source-only workspace package: `package.json` (its own
  dependencies, `exports` → `src/index.ts`), `tsconfig.json` (extends
  `../../../../tsconfig.base.json`; `references` kept by `nx sync`) and
  `vitest.config.ts`. Its specs run in the lib (`pnpm nx test
  @dafne/backend-customers`).
- A lib depends on the libs it imports (`"@dafne/backend-database-sales":
  "workspace:*"`); never import a lib's files by path. The app uses libs
  of every area (platform, auth, core, sales, tasks, notifications); the
  libs follow the areas' order (`../../../docs/boundaries.md`).
- The app bundles the libs with rspack (`rspack.config.js`), but loads npm
  packages from its own `node_modules` at runtime: a new runtime
  dependency of a lib goes in the app's `package.json` too.
- New libs and resources come from the `dafne` CLI, which also wires them
  into the app. `@dafne/backend-database-sales` holds the tables of the
  sales schema, `@dafne/backend-database-core` those of core (`src/tables`),
  with their migrations (`migrations/`): `pnpm dafne db generate
  [package]` writes one, `pnpm dafne db migrate` applies them
  (`@dafne/backend-migrator`). `dafne dev` runs the migrator first
  (`migrate:dev`, skipped without `MIGRATIONS_DATABASE_URL`). With
  `MIGRATE_ON_START=true` the built app migrates every schema before
  starting (`src/main.ts`; `rspack.config.js` copies the migrations into
  `dist/migrations`).
- Sign-in is `apps/auth/api`'s. This API has no Better Auth: the global
  `SessionGuard` (`@dafne/backend-session`, `SessionModule.forRoot({ app:
  'sales' })`) asks `AUTH_URL` for the session of each request's cookie and
  lets in the users with the `sales` app (or global admins). Controllers use
  `@Session()`, `@AllowAnonymous()`, `@Roles()` from
  `@dafne/backend-session`. The users' table is `auth.user`
  (`src/auth.ts` of the schema packages re-exports it, outside `tables/` so
  drizzle-kit leaves it out of their migrations): the core and sales tables
  point to it with foreign keys across schemas.
- The database: `DatabaseModule.forRoot({ relations })` in the app module,
  once, with the relations of `@dafne/backend-database-sales` (the sales,
  core and auth tables). The libs don't import `DatabaseModule`.

## Logs and telemetry

- `LoggerModule.forRoot({ app: 'sales' })` (`@dafne/backend-logger`) and
  `useAppLogger(app)` in `main.ts` make pino the logger: libs keep using
  Nest's `Logger`. `LOG_*` configure it (`.env.example`).
- `src/telemetry.ts` (`@dafne/backend-telemetry`) is a second rspack entry,
  `dist/telemetry.js`, loaded before the app with `node --import` (every
  start script). Off without `OTEL_EXPORTER_OTLP_ENDPOINT`. See
  `../../../docs/observability.md`.
