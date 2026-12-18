# dafne cli

The `dafne` command and an Nx plugin with the backend and frontend
generators. Usage is
in `README.md`.

TypeScript ESM, Node ≥ 26, **no build**: Node runs `src/index.ts` (type
stripping) and Nx loads the generators from their sources too. Hence only
erasable syntax (no enums, namespaces or constructor parameter properties;
`erasableSyntaxOnly` checks it) and relative imports end in `.ts`.
`pnpm test` (vitest), `pnpm typecheck` (TypeScript 7, its own script).

## Layout

- `generators.json`: the Nx generators (`nx g @dafne/cli:<name>`), each in
  `src/generators/<name>/` with `generator.ts` (default export) and
  `schema.json`:
  - `backend-resource`: contract, table, lib, service, controller (in a
    lib of its own, `packages/backend/<area>/<plural>`, or with `lib` in
    `packages/backend/<area>/<lib>/src/<plural>` of an existing one:
    `Ctx.lib`, `resourceSrc`; `serviceFile` finds the service either way
    for the syncs). `area` (`Ctx.area`, `ctxArea`: an existing lib's own
    area wins) is one of the areas with a schema package of tables
    (`tableAreas`: `database-<area>` with `src/schema.ts` and
    `src/tables/`; core, sales…): the table goes to `database-<area>/src/tables`, the
    templates import `@dafne/backend-database-<area>`; then the
    `fields` (`name:type[:option…]`) go into the table and the contract,
    service and specs are synced with them.
    Unless `permissions` is false (`--no-permissions`), its writes need
    its permissions (`wiring/permissions.ts`): the templates' `@Can` on
    create/update/delete and `PermissionsModule` (`Ctx.permissions`, the
    templates' `permissions`; `backend-lib` passes false), then
    `addPermissions`: the subject (`s.pascal`) and its actions in
    `PERMISSIONS` (`packages/contracts/src/auth/permissions.ts`, appended),
    `subjects.<S>` in the user groups' messages (`en.ts`, `it.ts`,
    sorted), and a hand-written migration of
    `@dafne/backend-database-auth` (`addCustomMigration`,
    `wiring/migrations.ts`, with the last snapshot's `ddl`: data only)
    giving the actions no migration gives yet to the `all_users` group,
    for the app of `SessionModule.forRoot({ app })` (default `sales`);
    `wirePermissionsLib` for the lib's and app's dependencies.
  - `backend-changelog` and `backend-fsm` work on an existing resource: their
    backend app is `--app`, else the one its lib is wired into
    (`resourceBackendApp`, `pieces/backend.ts`: the lib's package in the app's
    package.json; several is an error, `dafne g` asks), else `sales-api`.
  - `backend-changelog` (and `backend-resource` with `changelog`):
    `addChangelog` (`wiring/changelog.ts`) turns on a resource's change
    log: `<singular>.changelog.ts` (`templates/backend/changelog.ts`,
    the body's fields), `ChangelogModule.forFeature` in the module,
    `registry.for(<P>_RESOURCE…)` in the service, `GET :id/changes` and
    `ChangelogService` in the controller, the lib's and the app's
    dependencies and references. Each step is skipped when done already.
    With `partition`, a hand-written migration of
    `@dafne/backend-database-changelog` (`migration.sql` and a snapshot
    chained to the last one) for `changelog.change_<plural>`: one
    `CREATE TABLE … PARTITION OF`, or, when the resource was logged
    already, the version that moves its rows out of `change_default`. A
    module with a state machine also logs its status changes
    (`wireStatusChangelog`, `wiring/fsm.ts`).
  - `backend-fsm`: `addStateMachine` (`wiring/fsm.ts`) gives a resource a
    state machine: the `status` column (`--statuses`, `--initial`; an
    enum, NOT NULL, `@api nosave`) unless the table has one (named
    `status`, an enum, NOT NULL: a nullable one is refused), then
    `syncOne`; `<s>StatusBodySchema` and `nextStatuses` (a `known`
    member of the detail for the sync) in the contract;
    `<singular>.states.ts` and `<singular>.transition.ts`
    (`templates/backend/states.ts`, `transition.ts`; each status moves
    to the next); `FsmModule.forFeature` in the module, and
    `wireStatusChangelog` when it's logged (`changelogTransitionHook` in
    `<singular>.changelog.ts` and the machine's post hooks, `status` out
    of the logged fields); the service (the machine injected, `get`'s
    `return found;` with `nextStatuses`, a transition before `return id;`
    in `create` and after the `rowCount` check in `update`,
    `change<S>Status`, `nextStatuses`), its spec (a stand-in machine),
    the controller (`POST :id/status`, `POST next-statuses`), the
    packages. Each step skipped when done; a service that isn't the
    template's gets warnings. A resource with permissions (its subject in
    `PERMISSIONS`) gets `changeStatus`: in the catalog, its migration,
    `@Can` on `POST :id/status` (`ensureCan`), `PermissionsModule`
    (`wirePermissionsModule`); one without is left to the user, and the
    pages too (the next steps say so).
  - `backend-lib`: an empty lib, named as given (not pluralized), in
    `packages/backend/<area>` (`area`, default `sales`); it depends on
    the area's schema package when there is one (the templates'
    `database`).
  - `backend-area`: a new area (one lowercase word): `<area>: [what core
    uses, core]` added to `AREA_RULES` in `tools/boundaries.mjs`
    (`core/areas.ts`: `parseAreas`, `areasObject`), and unless
    `tables` is false its schema package (`templates/backend-area`, a
    copy of `database-sales` without tables: `schema.ts` with core's
    tables and `coreRelationParts`, `src/auth.ts`, `src/tables/<area>.ts`)
    and the root reference. No migration: the first `db generate` after
    a table creates the schema.
  - `backend-app`: a Nest app in `apps/<area>/<name>` (`templates/app`), on `--port`, else the first 3xxx port no app or `compose.yaml` service claims
    (`nextFreePort`, `usedPorts` of `core/workspace.ts`: `dafne.dev.port`, `--port N` of
    the scripts, `PORT` of `.env` and `.env.example`, `PORT ?? N` of `src/main.ts`), which
    migrates on startup with `MIGRATE_ON_START=true` (`@dafne/backend-migrator`),
    logs with pino (`@dafne/backend-logger`) and starts OpenTelemetry
    before the app (`src/telemetry.ts`, a second rspack entry loaded with
    `node --import`; `@dafne/backend-telemetry`). Its `area` (default the
    name's first word) gives the root module `DatabaseModule.forRoot({
    relations })` of `@dafne/backend-database-<area>` and
    `SessionModule.forRoot({ app: '<area>' })`; a missing area is created
    with `addArea` (backend-area's body), one without a schema package is
    refused. It also has `PermissionsModule`, the global `CacheModule` it
    needs, `LocaleInterceptor` and `CurrentUserInterceptor`; the health
    controller is `@AllowAnonymous()`. The libs (database, the area's
    schema package, session, permissions) go into the app with
    `ensureAppLib` (`wiring/backend.ts`: dependency, the npm packages of
    its workspace dependencies all the way down, references), which
    `wireLib`, `ensureAppDatabase` and `wirePermissionsLib` use too.
  - `contract`: a contract and its spec, in `packages/contracts/src/<area>`
    (`area`, default the area of the resource's backend, `resourceArea`, else
    `sales`; an existing contract stays where it is).
  - `frontend-lib`: an empty lib in `packages/frontend/<area>/<name>`
    (`area`, default `sales`; a name another area has is refused)
    (`templates/frontend-lib`; `src/form-hook.ts`, an empty
    `createAppFormHook({})` exported as `./form-hook`, `libFormHook`,
    which `wireResourceLib` adds to a lib from before and the resource
    form imports, `formHook` in the templates: `../` or `../../`), wired into a frontend app, `--app` (default
    `sales-web`): dependency, `transpilePackages`,
    `nx.sync.ignoredDependencies`, root reference. An existing lib
    (no `force`, no other `area`) is only wired: `wireExistingFrontendLib`
    (`wiring/frontend.ts`) wires it and its `@dafne/frontend-*`
    dependencies, all the way down, and their texts (`libMessageCatalogs`:
    each `messages/index.ts` with `<NAME>_MESSAGES`, through the package
    export next to it, `wireMessages`), and the tables its pages import
    from the app's `lib/<lib>.ts` and that lacks (`wireLibTableConfigs`:
    `wireAppTable` with the lib's `define<Plural>Table`, the shortest
    importing route as `path`, and the hidden fields when the pages
    import them). The schema has no `area` default,
    so an existing lib keeps its area.
  - `frontend-resource` and one generator per part, `frontend-data`,
    `frontend-actions`, `frontend-list`, `frontend-detail`, `frontend-form`,
    `frontend-nav`: thin wrappers of `generateFrontendPieces`
    (`src/generators/frontend-pieces.ts`) over the frontend pieces, in
    `apps/<area>/<app>` (`--app`, default `sales-web`) or in a frontend lib
    (`--lib`; `resolveTarget`: the lib given, else where the resource
    already is, else the app; a new lib goes into `area`, default the
    area of the resource's backend, `resourceArea`). A resource in a lib
    whose app lacks its pages (`--app` another app) is shared
    (`FrontendCtx.shared`): only the app's side is written (the lib wired
    with `wireExistingFrontendLib`, its table in `lib/<lib>.ts`, the route
    pages, the link); the lib's existing files are left as they are,
    unsynced, and a warning points to the pages other apps have. The
    whole resource is refused only when this app has its pages. The
    app configures each lib in one file, `lib/<lib>.ts` (`appConfigFile`,
    `dataFiles().appConfig`; created from `app/config.ts`, a header):
    per resource its table, `wireAppTable` (the data piece:
    `<plural>Table = define<Plural>Table({ path, hidden })`), and its
    hidden fields, `wireHiddenFields` (`wiring/frontend.ts`, also after
    any page of a lib target, for a resource from before):
    `<plural>HiddenFields = hiddenFields<<S>Detail>([])`, before the
    table, which reads it. The pages import both from `@/lib/<lib>`
    (the templates' `appLib`). `findFrontendTarget` looks in the libs
    before the app's `lib/<plural>.ts`, which may be a lib's
    configuration (`lib/customers.ts`). The lib's
    route pages wrap the table, the detail and the form in
    `<HiddenFields fields={<plural>HiddenFields}>`, and the detail sync
    writes `<Detail field="<key>">`. The list, detail and form are synced with
    the contract; message keys go into the app's catalogs, or the lib's
    for the resource's own namespace. A logged resource (`loggedFields`,
    `wiring/changelog.ts`: `ChangelogModule.forFeature` in its module,
    the fields of `<singular>.changelog.ts`, plus `status` with
    `changelogTransitionHook`) gets its history when
    `packages/frontend/platform/changelog` exists (`hasChangelogFrontend`):
    `FrontendCtx.changelog` (the templates' `changelog`, else null) adds
    the fetcher, the server action, `<singular>-changelog.tsx` and the
    History item of the detail actions; `wireChangelogFrontend` (after the
    pieces: a new lib's package.json is theirs) wires the lib and its
    texts (`wireMessages`). A resource with permissions, in an app that checks
    them (`@dafne/frontend-permissions` in its package.json:
    `frontendPermissions`), gets `FrontendCtx.can` (the templates' `can`,
    its actions, else null): the New, Edit and Delete buttons go in
    `<Can>`, and a lib depends on `@dafne/frontend-permissions`
    (`wirePermissionsFrontend`). The detail shows created/updated by
    (`UserInfo` in the contract) with `UserHoverCard` of
    `@dafne/frontend-users`: `wireUsersFrontend` wires it into the app
    (texts under `users`) and the lib, and warns when it's missing.
    `addHistory` puts the History item after
    the `<Can>` around Edit. Existing pages: `historyOfPages`
    (`sync/history.ts`, run by `backend-changelog` on every app with the
    resource's pages, `pagesApps` (`core/frontend-target.ts`: its route
    folder), and by `frontend-resource-sync`, whose app is by default the
    one with the pages (several: an error; `dafne sync` asks) adds what they lack with `addHistory`
    (the fetcher and action from `templates/frontend/partials`, which the
    data and actions templates include too; the sheet; the History item,
    its state and the sheet placed after Edit and the menu of the detail
    actions, warned when those aren't found) and `syncHistoryFields`
    (the logged fields the sheet's `fields` lacks).
  - `frontend-app`: a Next app in `apps/<area>/<name>` (`templates/frontend-app`, on `--port`, else the first free 4xxx port (`nextFreePort`, as `backend-app`),
    every file rendered, binaries copied as they are).
  - `remove-backend-db-column`: `removeField` for each column, then
    `syncOne` (with the dropped columns) and `syncDropped`
    (`sync/dropped.ts`: default sort, enums, specs) on each table that
    changed, and `pruneContractMessages`. The migration is the command's.
  - `contract-sync` (`dafne sync contract`): `syncOne` on a resource, or
    with `all` on every table file that has a contract (one the sync can't
    read is skipped, its partial edits undone with `Changes.checkpoint`);
    `service: false` leaves the service and its spec alone. Then
    `syncMessages`.
  - `frontend-resource-sync` (`dafne sync frontend-resource`): `syncResourcePages` (`sync/frontend.ts`)
    with `prune` (unless `keep`): the list, detail and form syncs also
    remove what the contract dropped, then the enum labels it no longer
    has, and `useIdForDropped` puts the record's label
    (`${t("<plural>.singular")} ${<record>.id}`) where the pages still read a
    dropped field; with `keep` those reads are warned as `file:line`.
    Then `historyOfPages` (a logged resource's history) and
    `pruneFrontendMessages`.
  `src/generators/run.ts` (`runGenerator`) wraps them: change set, Prettier,
  warnings, and the next steps printed after Nx writes the files.
- `src/index.ts`, `src/commands/`: the `dafne` command (commander, clack).
  `generate.ts` asks for what's missing (for a backend resource, a new
  lib or an existing one, the id, the fields, with the questions in `field-prompts.ts`, whether it keeps a change log;
  for a new lib, `backend-lib`, `backend-resource` in a lib of its own and `frontend-lib`, and for `frontend-resource` and its parts, the app it goes into, `askApp`, among
  `backendApps` / `frontendApps` of `core/workspace.ts` (a root module, a `next.config.ts`; asked only when there are several, `--app` checked against them);
  for `backend-resource --changelog` and `backend-changelog`, whether it gets a partition of its own; for `backend-fsm`
  without a status column, the statuses; `backend-changelog` and `backend-fsm`
  first check the resource exists, `crudResources`, and offers the closest, `core/names.ts` `closest`) and runs `nx g`: its
  kinds are the generators' names, and it rejects options a kind doesn't
  take. `remove.ts` (`dafne remove backend-db-column`: asks for the table
  and the columns, runs the generator, then `db generate` unless
  `--no-migration` or declined) and `sync.ts` (`dafne sync contract`,
  `dafne sync frontend-resource`) do the same for their generators. `db.ts` (`dafne db create | migrate | generate`): `generate`
  without a package asks among `schemaPackages` (`core/workspace.ts`:
  the `"dafne": { "schema" }` packages; `-y` or no terminal: the sales one),
  and checks a package given against them. `tasks.ts` maps
  `dev`, `test`, `build`, `lint`, `typecheck`, `run`, `affected` to
  `nx run-many`/`nx affected` (`core/nx.ts`); `dev` first starts the dev
  proxy (`core/dev-proxy.ts`: `https://<host>.dafne.localhost` → the apps'
  `dafne.dev` ports, on port 443 with 80 redirecting to it, else joining
  another `dafne dev`'s proxy, else 8443…; the certificate from mkcert,
  `core/dev-cert.ts`; plain HTTP on 80/8080… without mkcert or with
  `--no-https`; `--no-proxy`, `DAFNE_PROXY_PORT`) and passes the hosts it
  serves as `DEV_AUTH_ALLOWED_HOSTS`. Before that, `dev` starts the
  services of the root `compose.yaml` (`core/dev-services.ts`:
  `startServices`, never fatal: no Docker or a port another server holds
  leaves that service out; `--no-services`; the Grafana stack, `otel` and
  `alloy`, only with `--telemetry` or `DAFNE_TELEMETRY=true`: the compose
  profile `telemetry`), and `services.ts` wraps `docker compose` on it
  (`dafne services up [--telemetry] | down | status | logs`; down, status
  and logs always pass the profile).
- `src/core/changes.ts`: `Changes`, the old CLI's change set rebuilt on the
  Nx `Tree` (`exists`, `read`, `list`, `create`, `update`, `warn`), so the
  field, sync and wiring code from the old CLI works unchanged on it.
- `src/pieces/`: the pieces of a resource, `backendPieces` and
  `frontendPieces` (`data`, `actions`, `list`, `detail`, `form`, `nav`);
  `generatePieces` adds the missing dependencies (by marker file). `Ctx.app`
  is the backend app for backend pieces, the frontend app for frontend ones;
  `FrontendCtx.target` says whether the frontend code goes into the app or a lib.
- `src/core/frontend-target.ts`: `FrontendTarget` (app, or lib with its
  `dir` and `pkg`), `findFrontendTarget`, the paths of a resource's files
  in either layout (`dataFiles`, `formFiles`… `routeDir` always in the
  app) and `pageRefs`, how the synced code refers to them (imports, links,
  message-key type).
- `src/fields/`: column types and builders (`spec.ts`), `--field` specs
  (`parse.ts`: `parseFieldSpec`, and `formatFieldSpec` back), table file
  edits (`table-file.ts`, `operations.ts`: `addField`). `Tables.find`
  looks in every schema package (`tableFiles`); a key to another area's
  table (`tableImport`) is imported from `../<area>.js` of the package,
  which re-exports it from that area's package (both get the export), and
  only from an area the table's area uses (`areaRules`, from
  `tools/boundaries.mjs`); the users' table from `../auth.js`.
- `src/sync/`: reads a Drizzle table (`table.ts`: the `@api` tags,
  `API_TAGS`, and `@form`, each documented in `../../docs/column-tags.md`:
  keep it in line when a tag changes), decides where each
  column goes (`roles.ts`: `rolesOf`, `bodyNotNull` for `@api optional`,
  `savedFromBody` for `@api nosave`), merges into the contract (`contract.ts`), the
  service (`service.ts`) and the specs' samples (`service-spec.ts`);
  `resource.ts` (`syncOne`) runs them all; `body.ts` reads a body schema.
  Frontend: `response.ts` reads a contract's responses, `form.ts`,
  `table-page.ts` and `detail.ts` add the missing fields to the form, the
  list and the detail, and with `prune` remove what the contract dropped;
  `frontend.ts` runs them on a resource's files (`syncForm`, `syncList`,
  `syncDetailPage`, all three in `syncResourcePages`) on an app or lib
  target. Enum labels are `<S>_<FIELD>_OPTIONS` in the table config,
  except the `status`'s: `STATUS_OPTIONS` in `schema.ts` (the form's,
  written by the list and detail syncs too, since a state machine's
  status isn't in the body; `STATUS_ICONS` and `EDITABLE_STATUSES` go
  next to it by hand, as in the libs), imported by the table config
  (`PageRefs.schemaFromTable`), the columns and the detail. A table
  config that still declares `<S>_STATUS_OPTIONS` keeps it
  (`resourceRefs`). `dropped.ts` fixes what removed columns leave in the backend
  (default sort, enums, specs).
- `src/wiring/`: edits to existing files (`backend.ts`: app module,
  package.json, project references, schema.ts, the contracts' indexes
  (`wireContract`: the area's `index.ts`, created when missing, and the root's);
  `frontend.ts`: next.config.ts and tsconfig of a frontend app, sidebar
  links (`wireNav`, `lib/navigation.ts`), a lib for a resource
  (`createFrontendLib`, `wireResourceLib`: exports, dependencies, index,
  catalogs, `wireLibMessages` in `i18n/request.ts` and `global.d.ts`);
  `messages.ts`: message catalogs (the app's JSON, the contracts', the
  libs' `messages/<locale>.ts` found by `libCatalogs` from their
  `<X>MessageKey` type), `syncMessages` adds keys and
  `prune*Messages` removes those the changed files stopped using;
  `permissions.ts`: a resource's permissions, see backend-resource;
  `migrations.ts`: `addCustomMigration`, the hand-written migrations of
  the changelog partitions and the permission grants;
  `ast.ts`: helpers).
- `templates/backend` and `templates/frontend` (copies of the `customers`
  resource; their services and controllers implement `CrudService` /
  `CrudController` from `@dafne/backend-crud`, and the syncs find the
  methods by those fixed names: `list`, `get`, `create`, `update`; the
  writes run in `this.hooks` callbacks (`CrudHooks`), still named `body`),
  `templates/app` (`apps/sales/api` without its resources, the tasks
  client and the assistant),
  `templates/frontend-lib-resource` (a resource in a lib: copies of
  `packages/frontend/sales/sales-orders` without its order-specific code, `app/`
  for its route pages),
  `templates/frontend-app` (`apps/sales/web` without its resources and
  users pages; no sign-in pages nor account, which are `apps/auth/web`'s:
  its proxy sends signed-out users to `signInUrl(AUTH_WEB_URL, …)`, and only
  `no-access` stays), `templates/frontend-lib` (set up like
  `packages/frontend/auth/auth`). Dotfiles are stored without the dot.

## Rules

Templates, names, wiring, relations, messages and formatting:

- **Templates copy `customers`** (and `packages/frontend/sales/sales-orders` for
  a resource in a lib, `apps/sales/api`, `apps/sales/web` for the apps). When those
  patterns change, update the templates. They are rendered by
  `core/templates.ts` (EJS, escaping off), not by devkit's `generateFiles`,
  which escapes `<%= %>`.
- **A resource starts with no field**: only an `id`, the dates and the audit
  columns. The id is `serial` unless `idType` is `uuid` or `varchar`
  (`idLength`, default 36): `core/id.ts` holds what the backend templates
  write for each (`id` in their data, `renderBackend`), the frontend
  templates type it as `<S>Detail["id"]`. Its body is `z.strictObject({})`, its only filter and first sort
  field the `id` (always both, whatever its type, unless `@api nofilter` /
  `@api nosort`; as a filter a query param of digits, a
  uuid or text up to the id's length). A key to another record is a filter
  too: the id and the keys are in the service's `EXACT_FILTERS` (matched
  with `eq`; `syncService` keeps it in line, and adds it to a service from
  before it), the other filters use `ilike`), the pages name a record
  `${t("<plural>.singular")} ${<record>.id}` (title, breadcrumb, dialogs,
  aria-labels), the list sync adds the id as the first column, linking
  to the detail page, when the contract lists it (`@api` tags may not),
  and the form has an empty "Details" section (a `DetailSection` grid),
  where the sync puts the first `<form.AppField>`. The tests that need a field add a
  `name` themselves. A key to a serial id is `integer`, `requiredId` /
  `optionalId` in the contract, the `id` kind (text input) in the form; a
  key to a uuid id is `uuid`, `requiredUuid` / `optionalUuid` in the
  contract (the `uuid` kind, a text input, in the form); to a varchar id a
  `varchar` of its length, `requiredText` / `optionalText`.
- **Generators only touch the `Tree`**, through `Changes`. Nx writes it if
  the generator succeeds, and never with `--dry-run`. `create` fails on an
  existing file unless `--force`.
- **Wiring must be idempotent** (`ensure*` helpers) and is text insertions
  located with ts-morph, keeping the file's quotes, indents and commas.
- **Formatting:** `Changes.format()` runs Prettier on created files, and on
  edited files only if they were Prettier-clean before (not devkit's
  `formatFiles`: it would reformat `sales-api.module.ts`). A `.prettierrc`
  created in the same run is used for the files next to it.
- **A lib wired into an app** adds to the app its package, its
  dependencies (rspack loads npm packages from the app's `node_modules`),
  and the project references `nx sync` would write.
- **Generated code holds message keys**, and `syncMessages` adds them to the
  catalogs before the generator returns. Removals prune only the keys the
  run's changed files used before and no file uses now.
- **ts-morph forgets nodes when the text changes** (`insertText`,
  `removeText`, `replaceWithText`): a loop that edits looks its nodes up
  again after each edit, never reuses a list collected before.
- **Scope tags:** generated packages get their `nx.tags` (`scope:backend`,
  `scope:frontend`, and a lib's `area:<area>`), see `../../tools/boundaries.mjs`.
- Fixed paths are in `core/workspace.ts` (`apps`, `packages/backend`,
  `packages/frontend`, `packages/contracts`). The default apps are
  `sales-api` (backend) and `sales-web` (frontend).
- **Apps by area:** an app is named by its package (`sales-api`), its
  folder comes from `appDir` (the name split at its first dash:
  `apps/sales/api`; a one-word name stays at the top, `apps/auth/api`), and
  `workspaceApps` lists both depths back as names. Never build an app's
  path by hand (`apps/${app}`): use `backendApp` / `frontendApp`. Paths
  from an app back to the root (tsconfig references, the templates' `root`)
  come from `appToRoot`, never a fixed `../../`.
- **Backend areas:** the areas and what each uses are read from
  `tools/boundaries.mjs` (`areaRules`, `knownAreas`; the fixture has a
  copy, and a tree without it gets this repo's areas), never listed in
  the CLI. A lib is in `packages/backend/<area>/<lib>`. Find an
  existing one with `libPath` / `areaOf` (it scans the areas), never by
  building the path with an assumed area; a new one goes to the area asked
  (`DEFAULT_AREA`, `sales`). Platform libs (fsm, changelog,
  database-changelog) are at `backendLib(lib, PLATFORM_AREA)`; references
  between libs are relative (`posix.relative`). An area's schema package
  is `databaseLib(area)`, its `schema.ts` `dbSchema(area)`; core's
  relations go into `coreRelationParts`. Generated packages get
  `area:<area>` next to `scope:backend`. A lib wired into an app that
  has no `DatabaseModule.forRoot` gets it (`ensureAppDatabase`), and one
  whose tables the app's relations don't hold (another scenario's) is
  warned about.
- **Frontend areas:** the same areas, for the frontend libs
  (`packages/frontend/<area>/<lib>`, `area:<area>` next to
  `scope:frontend`). Find an existing one with `frontendLibPath` /
  `frontendAreaOf` (a `LibTarget` carries its `root` and `area`), list
  them with `frontendLibs`; never build the path with an assumed area.
  The changelog lib is in platform (`hasChangelogFrontend`).
- **Contracts by area:** `packages/contracts/src/<area>/<plural>.ts`
  (`contractsDir`), next to `common.ts` and `messages/` at the root, which
  the templates and the sync import as `../common.ts`,
  `../messages/index.ts` (the users' as `../auth/users.ts`). Find a
  contract with `contractFile(files, names)` (`contractAreaOf` scans the
  areas, then the resource's area), never by building the path.

## Testing

- `test/generators.test.ts` runs each generator on a copy of
  `test/fixtures/project` through an Nx `FsTree` (`test/helpers.ts`). The
  fixtures are copies of the real files the wiring edits: refresh them
  when those change.
- The other tests come from the old CLI (fields, contract/service sync,
  form/list/detail sync).
- `test/templates.test.ts` checks that `templates/frontend-app/messages`
  hold every key `apps/sales/web/messages` has in the namespaces the shared
  libs, the user menu and the no-access page read (`common`, `form`,
  `auth`, `account`):
  without them a generated app fails its typecheck. When sales-web gains
  such keys, add them to the template's `en.json.ejs` and `it.json.ejs`.
- **Changing a template or a generator:** also check the generated code.
  Never generate into the real workspace to test.
  1. Copy the monorepo into a scratch folder (without `node_modules`,
     `.next`, `.git`, `dist`, `.env`, `.nx`, `out-tsc`), `pnpm install --offline`.
  2. There: `pnpm dafne g backend-resource invoice --field … -y`,
     `g frontend-resource invoice`, `g frontend-resource <other> --lib <lib>`, `g backend-lib`, `g backend-app`,
     `g contract`, `g frontend-app`, `g frontend-lib`, and after changing
     a removal or a sync `remove backend-db-column <resource> <column> -y`
     and `sync frontend-resource <resource> -y` on a generated
     resource; then `pnpm install --offline` and `npx nx sync`.
  3. `npx nx sync:check` must find nothing, and
     `npx nx run-many -t lint typecheck test build` must pass.
