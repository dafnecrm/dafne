[← Index](README.md)

# The `dafne` CLI

`@dafne/cli` (`packages/cli`) is the `dafne` command. It does five things:

- **sets up** an instance: writes the `.env` files from a few questions,
  then starts the services, creates the database and migrates it;
- **generates** backend and frontend code (resources and their parts,
  libs, apps, contracts), through this workspace's own Nx generators;
- **changes** resources: removes table columns and syncs the code that
  follows them (contract, service, specs, pages);
- runs the **database** migrations;
- gives **shortcuts** for Nx tasks.

## Running it

From the root, with no build (Node runs the TypeScript sources):

```sh
pnpm dafne <command>
pnpm dafne --help
pnpm dafne g --help
```

Arguments left out are asked interactively. With `-y` (`--yes`) the CLI
never prompts and fails instead, which suits scripts and CI (`dafne setup
--yes` takes the defaults instead).

## Generating: `dafne g`

```sh
dafne g <kind> <name> [options]
```

The kind is the name of the generator: `backend-*`, `frontend-*` or
`contract`.

| Kind                | What it creates                                                        |
| ------------------- | ---------------------------------------------------------------------- |
| `backend-resource`  | contract + table + Nest lib with module, service, controller and specs |
| `backend-fsm`       | a resource's state machine: status column, states, transition, `POST :id/status` |
| `backend-lib`       | an empty Nest lib, `@dafne/backend-<name>`                              |
| `backend-area`      | a backend area: its rule in `tools/boundaries.mjs` and its schema package |
| `backend-app`       | a NestJS app in `apps/<area>/<name>` (`billing-api` → `apps/billing/api`), with its area's database, sign-in and permissions |
| `contract`          | a contract in `packages/contracts`                                     |
| `frontend-resource` | the pages of a resource: list, detail, form, actions, data, sidebar link |
| `frontend-list`     | its list page (and the parts it needs)                                 |
| `frontend-detail`   | its detail page                                                        |
| `frontend-form`     | its create/edit form and pages                                         |
| `frontend-actions`  | its server actions, form schema and delete dialog                      |
| `frontend-data`     | its API types, fetchers and table config (`lib/<plural>.ts`)           |
| `frontend-nav`      | its link in the sidebar                                                |
| `frontend-lib`      | an empty frontend lib, `@dafne/frontend-<name>`                         |
| `frontend-app`      | a Next.js app in `apps/<area>/<name>` (`billing-web` → `apps/billing/web`)                                      |

Common options:

| Option                | Meaning                                                           |
| --------------------- | ----------------------------------------------------------------- |
| `--dry-run`           | show what would change, write nothing                             |
| `--force`             | overwrite files that already exist (otherwise creating one fails) |
| `-y`, `--yes`         | never prompt                                                      |
| `--app <name>`        | the app to generate into: `backend-lib`, `backend-resource` (default `sales-api`); `frontend-resource`, its parts and `frontend-lib` (default `sales-web`); `backend-changelog`, `backend-fsm`: the app the resource's lib is in (by default the one whose package.json has it, asked when several; else `sales-api`). For a new lib (`backend-lib`, `backend-resource` in a lib of its own, `frontend-lib`) and for `frontend-resource` and its parts it's asked when left out and the workspace has more than one such app; it must be one of them |
| `--lib <name>`        | `frontend-resource` and its parts but `nav`: the frontend lib for the code (`packages/frontend/<name>`, created if missing); asked when left out, the app with `-y`. `backend-resource`: an existing backend lib for the module (`packages/backend/<area>/<name>/src/<plural>`); asked when left out, a new lib with `-y` |
| `--area <area>`       | `backend-resource`, `backend-lib`: the area of a new lib (`packages/backend/<area>`; a resource's table goes to `database-<area>`: `core`, `sales` or an area of `g backend-area`); asked when left out, `sales` with `-y`. An existing lib keeps its own. `backend-app`: the area of its database and sign-in (default the name's first word; created when missing) |
| `--port <port>`       | `backend-app` (the first free 3xxx port; `PORT` overrides it), `frontend-app` (the first free 4xxx port)  |
| `--field <spec>`      | `backend-resource`: a field of the new table, repeatable          |
| `--icon <name>`       | `frontend-resource`, `frontend-list`, `frontend-nav`: a lucide-react icon (default `FileIcon`) |
| `--section <title>`   | `frontend-resource`, `frontend-nav`: the sidebar section (default `CRM`, created if missing) |
| `--admin`             | `frontend-resource`, `frontend-nav`: an admin-only section (default `Admin`) |
| `--backend-url <url>` | `frontend-app`: its API, `BACKEND_URL` (default `http://localhost:3001`) |
| `--app-name <name>`   | `frontend-app`: its name in `app_access`, `APP_NAME` (default the name without `-web`) |

Names: a resource or contract can be singular or plural (`invoice`,
`invoices`, `invoiceItem`); a lib or app is used as given.

Nothing is written unless the whole generator succeeds. New files are
formatted with Prettier; edited files only if they were Prettier-clean
before. Wiring is idempotent: running again never registers twice.

### `g backend-resource`

```sh
dafne g backend-resource invoice
dafne g backend-resource invoice \
  --field number:string:length=20:required:unique \
  --field status:enum:values=draft|sent|paid:default=draft \
  --field dueDate:date \
  --field customer:ref:to=customers
dafne g backend-resource sales-order-type --lib sales-orders
dafne g backend-resource warehouse --area core   # shared by every scenario
```

It creates, following the patterns of the `customers` resource:

- `packages/backend/<area>/<plural>/`: the lib `@dafne/backend-<plural>`
  (module, service, controller, specs), a workspace package, in the area
  asked (`--area`: `sales`, or `core` for data every scenario shares); or,
  with `--lib <lib>` (the CLI asks: a new lib or an existing one), the same
  module, service, controller and specs in
  `packages/backend/<area>/<lib>/src/<plural>/`
  (as `sales-order-types` in `sales-orders`): the lib's index exports
  the module and the service, the lib gets the dependencies a new
  lib would have, and the app imports the module from `@dafne/backend-<lib>`;
- `packages/contracts/src/<area>/<plural>.ts` and its spec, exported from the area's `index.ts`;
- `packages/backend/<area>/database-<area>/src/tables/<plural>.ts`
  (`packages/backend/sales/database-sales/…`, or `core/database-core/…`).

And wires them: the lib into the app (`package.json`, app module, project
references; `DatabaseModule.forRoot({ relations })` when the app has
none), the table into its package's `schema.ts` (a core table's relations
into `coreRelationParts`, which the sales package merges), the contract
into the contracts' index, the message keys into the catalogs.

A key to another table (`--field customer:ref:to=customers`) may point to
its own area's tables, to core's and to the users; a sales table imports a
core one from `src/core.ts` of the sales package, which re-exports it (the
CLI adds it there, and to the core package's index). A core table never
points to a sales one.

Each resource starts with only an `id`: `serial` (an `integer` the
database picks) unless `--id-type uuid` (a random uuid the database picks)
or `--id-type varchar` (`--id-length`, default 36: random, picked by
Drizzle's `$defaultFn`); interactively the CLI asks for both. Besides the id: soft delete
(`deletedAt`) and created/updated by, no sample field.
Its pages name a record by its id: the title, the breadcrumb, the edit
page and the dialogs show `${t("invoices.singular")} ${invoice.id}`
("Invoice 12"), and the list's first column is the id, linking to the
detail page. Change them once a field names the record. Without
`--field`, the CLI asks for the fields one by one (an empty name ends the list). The fields go into the table; then the
contract, the service and the specs are synced with them.

#### Field specs

```
name:type[:option…]
```

| Part   | Values                                                                                                     |
| ------ | ---------------------------------------------------------------------------------------------------------- |
| Types  | `string`, `text`, `int`, `bigint`, `float`, `decimal`, `boolean`, `date`, `datetime`, `enum`, `json`, `ref` |
| Flags  | `required`, `unique`, `index`, `editor` (rich text, `text` only)                                           |
| Values | `length`, `values`, `default`, `precision`, `scale`, `api`, `to`, `relation`, `on-delete`, `inverse`        |

Lists use `|` (`values=draft|sent|paid`); `inverse=-` means no inverse
relation.

A `ref` adds a foreign key to the table in `to`:

| `relation`              | Column                          |
| ----------------------- | ------------------------------- |
| `many-to-one` (default) | `<name>Id` here, indexed        |
| `one-to-one`            | `<name>Id` here, unique         |
| `one-to-many`           | `<this>Id` on the other table   |
| `many-to-many`          | junction table `<this>_<other>` |

`on-delete`: `cascade`, `set null`, `restrict`, `no action` (default
`set null`, or `restrict` when `required`).

`api` controls where a column shows up in the contract:

| Tag                   | Effect                          |
| --------------------- | ------------------------------- |
| `internal`            | never in the contract           |
| `readonly`            | in responses only               |
| `writeonly`           | in the body only                |
| `detail`              | in the detail, not in the list  |
| `filter` / `nofilter` | force or prevent filtering      |
| `sort` / `nosort`     | force or prevent sorting        |

### `g backend-fsm`

```sh
dafne g backend-fsm invoice --statuses draft,sent,paid   # each moves to the next; paid is final
dafne g backend-fsm invoice --statuses draft,sent,paid --initial sent
dafne g backend-fsm activity                             # the table has a status enum: its values
```

Gives an existing resource a state machine (`@dafne/backend-fsm`):

- **Table and contract:** a `status` column, an enum, `NOT NULL`, default
  the initial status (`--initial`, else the first), `@api nosave` (the
  service's insert and update never write it), unless the table has
  one; then the contract is synced with it. The column must be named
  `status`, an enum and `NOT NULL`: a nullable one is refused (make it
  `.notNull().default(…)`, `dafne sync contract`, then run it again). It also gets
  `<singular>StatusBodySchema` and `nextStatuses` in the detail.
- **`<singular>.states.ts`:** `<S>_STATE_MACHINE` and `<S>_STATES`, each
  status moving to the next. Edit it: which status moves to which, with
  the guards and hooks of each passage.
- **`<singular>.transition.ts`:** reads the status (`FOR UPDATE`) and
  writes it.
- **Module:** `FsmModule.forFeature`. A resource with a change log also
  logs its status changes (`changelogTransitionHook`, in the machine's
  post hooks), and `g backend-changelog` on a resource with a machine
  does the same.
- **Service:** the machine injected, `get` answering `nextStatuses`, the
  body's `status` moved through it on create and update (same
  transaction), `change<S>Status` and `nextStatuses`. Its spec gets a
  stand-in machine.
- **Controller:** `POST :id/status` and `POST next-statuses`.
- **Packages:** `@dafne/backend-fsm` in the lib and the app, with the
  references.

Left to you: who may change the status (a `changeStatus` permission in
`packages/contracts/src/auth/permissions.ts` and `@Can` on the route), the
migration when the column is new (`pnpm dafne db generate`), and the
pages (`pnpm dafne sync frontend-resource <resource>`). Running it again
changes nothing.

### `g backend-lib`

```sh
dafne g backend-lib reports              # @dafne/backend-reports, wired into sales-api
dafne g backend-lib jobs --app worker    # wired into apps/worker
dafne g backend-lib reports --area core  # in packages/backend/core
```

An empty Nest lib in `packages/backend/<area>/<name>` (`--area`, asked;
default `sales`; the areas of `tools/boundaries.mjs`) (module,
`index.ts`, vitest), tagged `scope:backend` and `area:<area>`, and
registered in the app. It depends on its area's schema package, when the
area has one.

### `g backend-area`

```sh
dafne g backend-area service              # packages/backend/service, schema "service"
dafne g backend-area reporting --no-tables  # libs only, no schema package
```

A new area for a scenario (see [Project boundaries](boundaries.md#backend-areas)):

- its rule in `tools/boundaries.mjs` (`AREA_RULES`): it may use
  platform, auth, tasks, notifications and core, like `sales`, and no
  other area uses it. Edit the rule there to change that;
- unless `--no-tables`, its schema package
  `packages/backend/<name>/database-<name>` (`@dafne/backend-database-<name>`,
  Postgres schema `<name>`), set up like `database-sales`: `schema.ts`
  holds core's tables and relations too, `src/auth.ts` re-exports the
  users. No migration yet: the first `pnpm dafne db generate
  @dafne/backend-database-<name>` after its first table creates the
  schema.

The name is one lowercase word: it names the folder, the tag
(`area:<name>`), the Postgres schema and its `<name>Schema`. Then
`g backend-lib` and `g backend-resource` take `--area <name>`. A
resource's table may point to core's and auth's tables, never the other
way, nor to another scenario's.

The area's libs belong in an app of their own (`g backend-app <name>-api`,
which creates the area when it's missing, then `--app`): `sales-api`'s
database holds the sales, core and auth tables only, and the CLI warns
when a lib of another area is wired into it.

### `g backend-app`

```sh
dafne g backend-app billing-api --port 3002   # area billing (created if missing)
dafne g backend-app reports --area sales      # an app over the sales tables
```

A NestJS app in the folder its name gives, split at the first dash
(`billing-api` → `apps/billing/api`, a one-word name like `reports` →
`apps/reports`; `--area` doesn't change the folder), set up like
`apps/sales/api` without its resources: rspack build, vitest, oxlint, Prettier, a root module and a
health controller (`GET /`, open). Its `main.ts` migrates on startup with
`MIGRATE_ON_START=true`. The root module comes with:

- `DatabaseModule.forRoot({ relations })`, the relations of its area
  (`--area`, default the name's first word: `billing-api` → `billing`).
  A missing area is created as `g backend-area` does (rule and schema
  package); an area without a schema package (`platform`…) is refused.
- `SessionModule.forRoot({ app: '<area>' })` and `CurrentUserInterceptor`:
  every route needs a session of apps/auth/api (`AUTH_URL`) and a `<area>` row
  in `app_access`.
- `PermissionsModule` (`@Can`, `/me/permissions`) and the global
  `CacheModule` it needs (Redis at `REDIS_URL`, memory without it).
- `LocaleInterceptor`, `I18nExceptionFilter`, `PostgresErrorInterceptor`.

Its `package.json` lists these libs and their npm packages (down through
their workspace dependencies), and `.env.example` the variables.

### `g contract`

```sh
dafne g contract report              # packages/contracts/src/sales/reports.ts + spec
dafne g contract brand --area core   # packages/contracts/src/core/brands.ts
```

The contract goes into its area's folder (`packages/contracts/src/<area>`,
exported from its `index.ts`): `--area`, by default the area of the
resource's backend (table or lib), else asked (`sales` with `-y`). A contract
that exists stays where it is.

### `g frontend-resource` and its parts

```sh
dafne g frontend-resource invoice --icon ReceiptIcon   # every part
dafne g frontend-resource invoice --app billing-web    # in another frontend app
dafne g frontend-resource invoice --lib invoices       # in packages/frontend/sales/invoices
dafne g frontend-resource widget --lib widgets --area core   # a new lib in core
dafne g frontend-detail invoice                        # one part, where the resource is
dafne g frontend-resource customer --app hr-web        # a lib's resource in one more app
```

The pages of a resource in `apps/<area>/<app>` (default `sales-web`), following
the patterns of `customers`. Each part is a generator of its own:

| Part      | Files                                                                         | Needs                |
| --------- | ----------------------------------------------------------------------------- | -------------------- |
| `data`    | `lib/<plural>.ts` (API types, fetchers), `lib/<plural>-table.ts` (table config) | –                    |
| `actions` | `actions.ts`, `schema.ts` (form schema), `<singular>-dialogs.tsx`               | data                 |
| `list`    | `page.tsx`, `<plural>-table.tsx`, `<singular>-table-actions.tsx`                | data, actions        |
| `detail`  | `<singular>-detail.tsx` and its actions, `[id]/page.tsx`, `[id]/load-<singular>.ts` | data, actions    |
| `form`    | `<singular>-form.tsx`, `new/page.tsx`, `[id]/edit/page.tsx`                     | data, actions, detail |
| `nav`     | a link in `lib/navigation.ts`                                                  | –                    |

A resource that is in a lib already (as `customers`, in
`packages/frontend/core/customers`) goes into another app with `--app`:
only the app's side is written (the lib wired into the app, its table in
`lib/<lib>.ts`, the route pages, the link), the lib stays as it
is. The pages come from the templates: when the lib's components have
changed since, adjust them as the other apps' pages are (the generator
warns). It's refused only when that app has the pages already.

Each app can leave fields of a lib's resource out, e.g. hr-web the
customers' sales rep. They're the app's own definition, one per resource
in its configuration of the lib, `lib/<lib>.ts` (the generator adds it,
with none hidden, before the resource's table):

```ts
export const customersHiddenFields = hiddenFields<CustomerDetail>(["assignedToId"]);
```

The app's table config takes it (`define<Plural>Table({ path, hidden:
customersHiddenFields })`): no column, filter or sort on those fields,
not even from the URL. The generated pages (list, detail, new, edit)
pass it to `<HiddenFields>`: the form leaves those fields out, and
`<Detail field="…">` (which the sync writes) renders nothing. The API
still has them.

A resource that keeps a change log (`ChangelogModule.forFeature` in its
module, from `g backend-changelog`) also gets its history: `data` adds
`list<Singular>Changes` (GET `/<plural>/:id/changes`), `actions` the server
action `get<Singular>Changes`, `detail` a `<singular>-changelog.tsx` sheet
(`@dafne/frontend-changelog`, one label per logged field, plus `status`
when a state machine logs its transitions) opened by a History item of
the detail page's menu; `@dafne/frontend-changelog` is wired into the app
(and the resource's lib) with its texts under `changelog`. Turned on
after the pages exist, `g backend-changelog` adds the history to them (in
`sales-web` or a lib), and `sync frontend-resource` adds it to pages that
lack it (any app, `--app`) and names the newly logged fields in the
sheet. A detail-actions file that isn't as generated (no Edit item,
delete state or menu) gets a warning: open the sheet from it by hand.

Pages live in `app/[locale]/(app)/<plural>/`. A part also generates the
parts it needs, if they're missing. The list, detail and form are synced
with the contract (`packages/contracts/src/<area>/<plural>.ts`): they get its
fields, enum options included, so generate the backend first
(`g backend-resource`). The message keys go into the app's catalogs
(`messages/en.json`, `it.json`); Italian texts start in English.

**App or lib.** Without `--lib` the command asks where the code goes: the
app (as above), an existing frontend lib or a new one (default name: the
plural); `-y` without `--lib` means the app. A resource that already has
a place (`lib/<plural>.ts` in the app, or `define<Plural>Table` in a lib)
is generated there without asking. A new lib goes into the area of the
resource's backend (its table's, else its lib's), or `--area` (asked in a
terminal); an existing lib stays in its own. A lib follows `packages/frontend/sales/sales-orders`:

| Where                                    | Files                                                                                 |
| ---------------------------------------- | ------------------------------------------------------------------------------------- |
| `packages/frontend/<area>/<lib>/src`     | `types.ts`, `server.ts` (fetchers), `<plural>-table.ts` (`define<Plural>Table({ path })`), `actions.ts`, `schema.ts`, `index.ts` |
| `…/src/components`                       | `<singular>-dialogs`, `<plural>-table`, `<singular>-table-actions`, `<singular>-detail` and its actions, `<singular>-form` |
| `…/src/messages`                         | `en.ts`, `it.ts`, `index.ts`: the resource's texts, `<PLURAL>_MESSAGES`, `<Plural>MessageKey` |
| `apps/<area>/<app>`                             | the route pages, `[id]/load-<singular>.ts`, `lib/<lib>.ts` (the app's configuration of the lib: each resource's table and hidden fields), the sidebar link |

When the lib is named otherwise than the resource, its files go in
`src/<plural>` and its exports under `./<plural>`. A new lib is created as
by `g frontend-lib`; the package's exports and dependencies, its entry
point and the texts' place in the app (`i18n/request.ts`,
`i18n/global.d.ts`) are added if missing. Then `pnpm install` (new lib),
`pnpm nx sync`.

### `g frontend-app`

```sh
dafne g frontend-app billing-web --backend-url http://localhost:3003
```

A Next.js app in the folder its name gives, split at the first dash
(`billing-web` → `apps/billing/web`), set up like `apps/sales/web` without its
resources: the frontend libs, next-intl (English and Italian), sidebar and
an empty dashboard. No sign-in pages nor account: its `proxy.ts` sends
signed-out users to the central sign-in (`apps/auth/web`, `AUTH_WEB_URL`),
which comes back, and its user menu links to the account there; only
`/no-access` is its own. Admins see, as in `apps/sales/web`, a Settings
section with Access (users, user groups, security settings): pages of
`apps/auth/web`, linked with a way back (`authWeb: true` in
`lib/navigation.ts`). Tagged `scope:frontend`. Its URL must be in
`AUTH_ALLOWED_HOSTS` (or `TRUSTED_ORIGINS`) of `apps/auth/api` and in
`REDIRECT_HOSTS` of `apps/auth/web`; its
pages come from `g frontend-resource … --app <name>`. Its `.env.example`
has `APP_NAME` (`--app-name`, default the name without `-web`): only the
users with it in `app_access` get in (the others see `/no-access`), and a
user created there gets only it.

### `g frontend-lib`

```sh
dafne g frontend-lib charts                    # @dafne/frontend-charts, in packages/frontend/sales
dafne g frontend-lib charts --area core        # in packages/frontend/core
dafne g frontend-lib charts --app billing-web  # used by another frontend app
dafne g frontend-lib user-groups --app hr-web  # an existing lib: wired into the app
```

An empty lib in `packages/frontend/<area>/<name>` (`--area`, an area of
`tools/boundaries.mjs`, asked in a terminal, default `sales`), set up like
`packages/frontend/auth/auth`, tagged `scope:frontend` and `area:<area>`,
with its forms' hook, `src/form-hook.ts` (`export const useAppForm =
createAppFormHook({})`, exported as `./form-hook`: the lib's own fields,
a picker for instance, go into it), which the forms of its resources
use, and wired into the
frontend app (default `apps/sales/web`): dependency, `transpilePackages` in
`next.config.ts`, `nx.sync.ignoredDependencies`, root project reference.

On a lib that exists (without `--force`, which would overwrite it with an
empty one), nothing in the lib changes: it's only wired into the app, with
the frontend libs it depends on (`@dafne/frontend-*` in its package.json,
all the way down, since Next compiles their sources too), and the texts of
each: every `messages/index.ts` exporting `<NAME>_MESSAGES` and its
`<Name>Messages` type is merged into the app's `i18n/request.ts` and
`i18n/global.d.ts` under `<name>` (`USER_GROUPS_MESSAGES`: `userGroups`),
imported through the package export next to it (`.`, `./chat`…). The
app's `messages/<locale>.json` is merged over them (`mergeMessages`):
repeating a lib's key there overrides its text in that app only. When the
app's pages import a table of the lib (`<plural>Table` from `@/lib/<lib>`)
that the app's `lib/<lib>.ts` lacks, it's added as in `apps/sales/web/lib`
(`define<Plural>Table({ path })`, the path of the shortest of those pages,
with `<plural>HiddenFields` when the pages import it too).
Its pages (routes, sidebar links) aren't copied: they stay to you.

### After generating

The generator prints the next steps. Usually:

```sh
pnpm install          # links the new package
pnpm nx sync          # TypeScript project references
pnpm dafne db generate   # after a new table: its migration (asks the schema package)
pnpm dafne typecheck @dafne/sales-web   # after new pages: also generates their route types
```

### Running the generators with Nx

Each kind is the Nx generator of `@dafne/cli` with the same name:

```sh
pnpm nx g @dafne/cli:backend-resource invoice --fields=number:string:required
pnpm nx g @dafne/cli:backend-lib reports
pnpm nx g @dafne/cli:backend-app worker
pnpm nx g @dafne/cli:contract report
pnpm nx g @dafne/cli:frontend-resource invoice --icon=ReceiptIcon
pnpm nx g @dafne/cli:frontend-list invoice --app=billing-web
pnpm nx g @dafne/cli:frontend-app billing-web
pnpm nx g @dafne/cli:frontend-lib charts
pnpm nx g @dafne/cli:remove-backend-db-column sales-orders --columns=name
pnpm nx g @dafne/cli:frontend-resource-sync sales-orders
pnpm nx list @dafne/cli
```

Don't use `@nx/nest`'s generators: they write a `project.json`, which this
workspace doesn't use.

## Changing a resource: `dafne remove`, `dafne sync`

```sh
dafne remove backend-db-column [table] [columns...]   # remove columns, sync the backend, generate the migration
dafne sync contract [resource]                        # bring the contract, service and specs in line with the table
dafne sync frontend-resource [resource]               # bring the pages in line with the contract
```

### `remove backend-db-column`

```sh
dafne remove backend-db-column                     # asks for the table and the columns (several)
dafne remove backend-db-column sales-orders name
dafne remove backend-db-column sales-orders name notes --no-migration
```

Removes the columns from the table file, with their indexes; a foreign key
(`customer` or `customerId`) takes its relations, a one-to-many removes the
key on the other table, a many-to-many its junction table. Then, for each
table that changed, it syncs the contract (body, query, sort and filter
fields, responses, enums only those columns used), the service (queries,
default sort) and the specs (samples, expected rows and failures, filter and
sort tests; a test only about a removed field goes). Message keys only the
removed columns used leave the contracts' catalogs.

Last, it asks whether to generate the migration (default yes;
`--migration` / `--no-migration` skip the question, `-y` means yes):
`dafne db generate <the table's schema package> --name drop-<table>-<columns>`. Never with `--dry-run`.

### `sync contract`

```sh
dafne sync contract                      # asks for the resource
dafne sync contract sales-orders
dafne sync contract --all --dry-run      # every table that has a contract
dafne sync contract sales-orders --no-service  # only the contract and its spec
```

Brings `packages/contracts/src/<area>/<plural>.ts` in line with
`packages/backend/<area>/database-<area>/src/tables/<plural>.ts`: the body schema, the
sort and filter fields, the list query and the response types (child
tables, e.g. customer addresses, too). New columns are added, columns gone
from the API are removed, hand-written validation and members that aren't
columns are kept (and listed). Then the service's queries (list select,
detail columns, insert, update) and the sample bodies of the specs.
`/** @api <tag> */` above a column decides where it goes: `internal`,
`readonly`, `writeonly`, `detail`, `filter`, `nofilter`, `sort`, `nosort`,
`input`, `optional`, `nosave` (each in [Column tags](column-tags.md), with
the defaults and `@form plain | editor`).
The `id` is always a filter and a sort field, and every key to another
record (`customerId`) a filter: these match exactly (`?id=12`,
`?customerId=3`; `EXACT_FILTERS` in the service, which the sync keeps in
line and adds to an older service), unless tagged `nofilter` / `nosort`;
the other filters match text the field contains. With `--all`, a contract the sync can't read (e.g. `countries`, with no
body) is skipped. Then `dafne sync frontend-resource <resource>`.

### `sync frontend-resource`

```sh
dafne sync frontend-resource orders      # in the app that has its pages (asked when several)
dafne sync frontend-resource invoices --app billing-web --dry-run
dafne sync frontend-resource orders --keep   # only add, keep what the contract dropped
dafne sync frontend-resource sales-orders    # a resource in a lib: found by itself (or --lib)
```

Brings the pages of a resource in `apps/<area>/<app>` (`--app`, by default the
frontend app that has its route folder, `app/[locale]/(app)/<plural>`: asked
when several do, and without a resource the list shows every app's; else
`sales-web`), or in
a frontend lib (its components, table config, schema and texts), in line
with its contract: the form with the body, the list and the detail with the
responses. Fields the contract gained are added; those it dropped are
removed (inputs, defaults, columns, sort and filter fields, `<Detail>`s, enum
labels and the imports and message keys only they used), and a default sort
on a dropped field moves to `id`. Where the pages still read a
dropped field (the title in `[id]/page.tsx`, the breadcrumb, the dialogs,
the row actions), the record's label takes its place,
`${t("orders.singular")} ${order.id}` ("Order 12"), and the field leaves
the `<Singular>Ref` type. With `--keep` those reads are only listed, as
`file:line`. Then `pnpm dafne typecheck @dafne/sales-web`.

The list's first column is the id, linking to the detail page, unless the
id's `@api` tags keep it out of the list (`detail`, `internal`): then there
is no id column (an existing one goes), and the sync warns that the row
links, actions and ids read it. A field that must stay off a page: `{/* dafne-ignore:
<field> */}`.

## Setting up an instance: `dafne setup`

```sh
dafne setup            # asks, then writes the .env files and offers the next steps
dafne setup --yes      # the defaults and the current values, no question, every step
```

The first installation (`src/commands/setup.ts`, `src/core/setup.ts`), and
any later change to what it asks: running it again is safe.

1. **Checks** Node (≥ 26, or it stops), Docker and mkcert (a warning and
   its fix).
2. **Asks** for the services (Docker, `compose.yaml`, or your own: then the
   PostgreSQL superuser URL, the Redis URL and the Gotenberg URL), the
   database's name, owner and password (default `dafne` / `dafne` /
   `secret`), the admin's email and password, whether the admin is a
   super-admin, and a Resend API key (optional). Passwords are asked
   hidden; an empty answer keeps the current one.
3. **Writes the 6 `.env` files** (`apps/auth/api`, `apps/auth/web`, `apps/sales/api`,
   `apps/sales/tasks`, `apps/sales/web`, `packages/backend/platform/migrator`)
   after showing, file by file, the keys that change (passwords, keys and
   secrets hidden) and asking to confirm.
4. **Offers**, one by one, `services up` (Docker only), `db create` and
   `db migrate`, and stops at the first that fails.

| Key | Files | From |
| --- | ----- | ---- |
| `DATABASE_URL`, `MIGRATIONS_DATABASE_URL` | auth, sales-api, sales-tasks; migrator | the database, owner and password, on the superuser URL's server (password URL-encoded) |
| `ADMIN_DATABASE_URL` | migrator | the superuser URL (Docker: compose's `postgres` / `secret`) |
| `REDIS_URL` | auth, sales-api, sales-tasks | the Redis URL |
| `GOTENBERG_URL` | sales-api | the Gotenberg URL |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `SUPER_ADMIN_EMAILS` | auth | the admin (other emails in `SUPER_ADMIN_EMAILS` stay) |
| `BETTER_AUTH_SECRET` | auth | generated (32 random bytes, base64) while it is the example's placeholder |
| `RESEND_API_KEY` | auth, sales-tasks | the key, else the placeholder `re_xxx` |

A missing file is created from its `.env.example`; in an existing one only
those keys change, and every other line (values, comments, order) stays
(`src/core/env-file.ts`). Values are written as dotenv and Node read them
(in single quotes when they hold a space, `#` or a quote). The current
files give the next run its defaults, so the same answers change nothing.
Choosing Docker after your own services puts the compose URLs back.

Without a terminal it runs as with `--yes`. It doesn't touch the ports,
the app URLs, the assistant, telemetry or logs, nor `COMPOSE_PROJECT_NAME`
and the `DAFNE_*` variables (shell only): see
[Getting started](getting-started.md#configuration).

## Databases

```sh
dafne db create                          # the database and its owner (MIGRATIONS_DATABASE_URL), as ADMIN_DATABASE_URL
dafne db migrate                         # apply every schema's pending migrations
dafne db generate --name x               # a migration from the table changes: asks which schema package
dafne db generate <package> --name x     # of that schema package (e.g. @dafne/backend-database-hr)
dafne db generate -y --name x            # without asking: @dafne/backend-database-sales
dafne db generate --custom --name x      # an empty migration, for SQL by hand
```

They run the targets of `@dafne/backend-migrator` and of the schema
packages. `migrate` needs `MIGRATIONS_DATABASE_URL`. See
[Databases and migrations](databases.md).

## Running tasks

```sh
dafne dev                            # @dafne/auth-api, @dafne/auth-web, @dafne/sales-api, @dafne/sales-tasks, @dafne/sales-web in watch mode, at https://<app>.dafne.localhost
dafne dev @dafne/worker              # given projects
dafne test                           # every project
dafne test @dafne/backend-customers
dafne build | lint | typecheck [projects...]
dafne run test:e2e @dafne/sales-api    # any target
dafne affected                       # lint, typecheck, test, build of what changed
dafne affected test                  # only some targets
dafne projects                       # list the projects
dafne projects -t dev                # those with a target
```

They run `nx run-many` (or `nx affected`) with the terminal attached; Nx
adds the dependencies each target needs.

### The dev proxy

`dafne dev` first starts a proxy (`src/core/dev-proxy.ts`, Node only)
that serves each app it starts at `https://<host>.dafne.localhost`, the
host and port being the app's `"dafne": { "dev": { "host", "port" } }` in
its `package.json` (`dafne g frontend-app` and `backend-app` write it).
`*.localhost` resolves to the loopback by itself (browsers, macOS, Node),
so there is no hosts file to edit.

- **HTTPS** with [mkcert](https://github.com/FiloSottile/mkcert), as
  Drizzle Studio does: when it's installed, `dafne dev` makes one
  certificate for `*.dafne.localhost` from mkcert's local CA (kept in
  `~/Library/Application Support/dafne/certs` on macOS, renewed when it
  nears its end), serves HTTPS on port 443 and redirects port 80 to it.
  If the browser warns about the certificate, run `mkcert -install` once
  (it trusts the CA). Without mkcert, or with **`--no-https`**, the
  proxy serves plain HTTP on port 80. TLS ends at the proxy: the apps get
  HTTP, with `X-Forwarded-Proto: https`.
- **Ports 80 and 443.** macOS lets a non-root process take them only on
  every address, so the proxy listens there and drops connections that
  don't come from this machine.
- **Port taken.** If another `dafne dev` holds it (another worktree),
  the new one adds its apps to that proxy and removes them when it stops.
  If something else holds it, the proxy takes the first free port from
  8443 (8080 on HTTP): `https://sales-web.dafne.localhost:8443`. The
  redirect from port 80 is skipped when that port is taken.
- **`DAFNE_PROXY_PORT=<port>`** fixes the port: no fallback, an error if
  it's taken. **`--no-proxy`**: no proxy, only `localhost:<port>`.
- The apps get the hosts served in `DEV_AUTH_ALLOWED_HOSTS`: `apps/auth/api`
  trusts them (with the port, when it isn't the default one), on top of
  `AUTH_ALLOWED_HOSTS`.
- **<https://dafne.localhost>** lists the running apps as links. Nx's
  terminal UI covers the URLs `dafne dev` prints before it starts, so
  that page is where to find them. A host the proxy doesn't know gets the
  same list, with a 404.
- The proxy keeps the browser's `Host` and passes WebSockets (Next's HMR)
  through. An app that isn't up yet gets a 502. The frontends' server-side calls
  (`BACKEND_URL`, `AUTH_URL`) skip it and go straight to the ports.

### Development services

Before the apps (and the migrations they run first), `dafne dev` starts
the services of `compose.yaml`, PostgreSQL 18, Redis 8 and Gotenberg 8
(`src/core/dev-services.ts`: `docker compose up -d --wait`, which returns
at once when they run already). They keep running after `dafne dev`
stops. Without Docker, or when a port is held by another server (e.g.
Postgres.app on 5432), that service isn't started and the apps use what
their `.env` points to. `--no-services` skips them.

The Grafana stack (`otel`, `alloy`: [Observability](observability.md)) is
opt-in, the compose profile `telemetry`: `dafne dev --telemetry` (or
`DAFNE_TELEMETRY=true`) starts it too. Without it the apps only log to the
console.

```sh
dafne services up [--telemetry] # start them, wait until healthy
dafne services status          # ports and health
dafne services logs [db|redis|gotenberg|otel|alloy] # follow the logs
dafne services down [-v]       # stop them, the Grafana stack too (-v: and delete the data)
```

`DAFNE_DB_PORT` / `DAFNE_REDIS_PORT` / `DAFNE_GOTENBERG_PORT` move them
off 5432 / 6379 / 3100.
`COMPOSE_PROJECT_NAME` (default `dafne`) runs another set of them, with
its own containers and data: see
[Services in a second compose project](getting-started.md#services-in-a-second-compose-project-dafne-2).

| Option            | Meaning                                                   |
| ----------------- | --------------------------------------------------------- |
| `--pick`          | choose the projects interactively, from those with the target |
| `--skip-nx-cache` | run even what is cached                                   |

## See also

- [Recipes](workflows.md)
- [Databases and migrations](databases.md)
- [Build system (Nx)](nx.md)
- [CI and contributing](contributing.md#changing-the-cli)
