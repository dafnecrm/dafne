# @dafne/cli

The `dafne` command: generates backend and frontend code (resources and
their parts, libs, apps, contracts) through Nx generators, runs the
database migrations and Nx tasks.

From the root: `pnpm dafne <command>` (no build needed). Arguments left out
are asked interactively; `-y` fails instead.

## Generating

```sh
dafne g backend-resource invoice         # contract + table + lib with service and controller (asks the area: sales, core…)
dafne g backend-resource warehouse --area core   # in packages/backend/core, its table in database-core
dafne g backend-resource invoice-line --lib invoices   # the module in packages/backend/sales/invoices/src/invoice-lines
dafne g backend-resource invoice --changelog --partition   # with its change log, in a partition of its own
dafne g backend-resource note --no-permissions   # writes open to any signed-in user (no @Can)
dafne g backend-changelog customer       # turn on the change log of an existing resource (asks: own partition?)
dafne g backend-fsm invoice --statuses draft,sent,paid   # a state machine: status column, states, transition, POST :id/status
dafne g backend-lib reports              # empty Nest lib: @dafne/backend-reports (asks the area)
dafne g backend-lib jobs --app worker    # wire the lib into another app (default: sales-api)
dafne g backend-area service             # a new area: its boundaries rule and schema package (--no-tables: libs only)
dafne g backend-app billing-api --port 3002   # NestJS app in apps/billing-api: area billing's database, sign-in, permissions
dafne g contract report                  # packages/contracts/src/sales/reports.ts (--area: another area)
dafne g frontend-resource invoice        # list, detail, form, actions, data and sidebar link
dafne g frontend-resource invoice --lib invoices   # the same, in packages/frontend/sales/invoices
dafne g frontend-list invoice            # one part: list | detail | form | actions | data | nav
dafne g frontend-app billing-web         # Next.js app in apps/billing-web
dafne g frontend-lib charts              # @dafne/frontend-charts, used by apps/sales/web
dafne g frontend-lib users --app hr-web  # an existing lib: wired into another app, with its texts
```

The kind is the generator's name. Options: `--dry-run`, `--force`
(overwrite), `-y`; `--app` picks the app to generate into (a backend app
for `backend-*`, a frontend one for `frontend-*`); `--lib` puts a frontend
resource in a frontend lib, and a backend resource's module in an existing
backend lib (both asked when left out); `--icon`, `--section`,
`--admin` set the sidebar link of a frontend resource.

`g backend-resource` asks for the fields of the new table (an empty name ends the
list), or takes them with `--field`, repeatable:

```sh
dafne g backend-resource invoice \
  --field number:string:length=20:required:unique \
  --field status:enum:values=draft|sent|paid:default=draft \
  --field dueDate:date \
  --field customer:ref:to=customers
```

The spec is `name:type[:option…]`. Types: `string`, `text`, `int`, `bigint`,
`float`, `decimal`, `boolean`, `date`, `datetime`, `enum`, `json`, `ref`.
Flags: `required`, `unique`, `index`, `editor`. Values: `length`, `values`,
`default`, `precision`, `scale`, `api`, `to`, `relation`, `on-delete`,
`inverse` (`-` for none); lists use `|`.

The fields go into the table, then the contract, the service and their
specs are synced with them. A resource starts with only an `id` (no
sample field); its pages name a record "Invoice 12" and list it by id.
The id is `serial` unless `--id-type` says otherwise (asked when
interactive): `uuid` (random, picked by the database) or `varchar`, of
`--id-length` characters (default 36, asked), random by default
(`$defaultFn`). The contract, service, controller (`IdPipe`, `UuidPipe`,
`TextIdPipe`), specs and a key to the resource follow it:

```sh
dafne g backend-resource payment --id-type uuid
dafne g backend-resource voucher --id-type varchar --id-length 12
```

Its writes need its permissions, unless `--no-permissions`: the subject
(its singular, `Invoice`) with `create`, `update`, `delete` in
`PERMISSIONS` (`packages/contracts/src/auth/permissions.ts`), its label in the
user groups' page (`@dafne/frontend-user-groups` messages, `en.ts` and
`it.ts`: translate the Italian one), `@Can` on the controller's write
routes with `PermissionsModule` in the module, and a migration of
`@dafne/backend-database-auth` giving them to the group of all users
(`pnpm dafne db migrate`), so nothing changes for anyone until an admin
takes them away. `g backend-fsm` on such a resource adds `changeStatus`
the same way (`@Can` on `POST :id/status`, its own migration), and
`g frontend-resource` puts the New, Edit and Delete buttons in `<Can>`
(`@dafne/frontend-permissions`) when the app checks permissions.

`g frontend-resource` (and each part) writes the pages in
`apps/<area>/<app>/app/[locale]/(app)/<plural>/`, synced with the contract's
fields, and adds their message keys to the app's catalogs. A part also
generates the parts it needs. It asks whether the code goes into the app
or into a frontend lib (`--lib <name>`; `-y` without it: the app). In a
lib, as `packages/frontend/sales/sales-orders`: data, actions, components and
the resource's texts go into `packages/frontend/<lib>/src` (or
`src/<plural>` when the lib has another name), created and wired into the
app (`i18n/request.ts`, `i18n/global.d.ts`) if missing; the route pages,
the app's configuration of the lib (`lib/<lib>.ts`: the resource's table
and hidden fields, next to the lib's other resources') and the sidebar
link stay in the app. A resource
that already has a place is generated there. A resource that keeps a
change log (`g backend-changelog`) also gets its history: a fetcher, a
server action, `<singular>-changelog.tsx` (a sheet of
`@dafne/frontend-changelog` naming the logged fields) and a History item
in the detail page's menu. Pages that exist already get it from
`g backend-changelog`, or from `sync frontend-resource` (which also names
the fields logged since).

Each command runs a generator of this package, which can also be run with
Nx directly:

```sh
pnpm nx g @dafne/cli:backend-resource invoice --fields=number:string:required
pnpm nx g @dafne/cli:backend-lib reports
pnpm nx g @dafne/cli:backend-app worker
pnpm nx g @dafne/cli:contract report
pnpm nx g @dafne/cli:frontend-resource invoice
pnpm nx g @dafne/cli:frontend-app billing-web
pnpm nx g @dafne/cli:frontend-lib charts
pnpm nx list @dafne/cli
```

After generating: `pnpm install` (links new packages), `pnpm nx sync`
(project references), and for a table `pnpm dafne db generate`.
The generator prints these steps.

## Changing a resource

```sh
dafne remove backend-db-column orders name   # table, contract, service, specs, then the migration (asked, default yes)
dafne remove backend-db-column               # asks for the table and the columns
dafne sync contract orders                   # contract, service queries and specs follow the table (or --all)
dafne sync frontend-resource orders          # form, list and detail follow the contract: adds and removes fields
```

`sync contract` takes `--all`, `--no-service` (only the contract and its
spec) and `--dry-run`. It edits, it doesn't regenerate: hand-written
validation and members that aren't columns stay. `/** @api <tag> */`
above a column in the table decides where it goes (`internal`,
`readonly`, `writeonly`, `detail`, `filter`, `nofilter`, `sort`, `nosort`,
`input`, `optional`, `nosave`; all of them, with `@form`, in
[docs/column-tags.md](../../docs/column-tags.md)).
The `id` is always a filter and a sort field, a key to another record
(`customerId`) always a filter: both match exactly, unless tagged
`nofilter` / `nosort`.

`remove backend-db-column` takes `--no-migration` and `--dry-run`;
`sync frontend-resource` takes `--app`, `--lib` (found by itself when
left out), `--keep` (only add) and `--dry-run`. A dropped field the pages still read (the page title, a
dialog…) becomes the record's label, "Order 12" (with `--keep` it's only
listed). The id is the list's first column unless its `@api` tags keep it
out of the list.

## Databases

```sh
dafne db create                      # the database and its owner (MIGRATIONS_DATABASE_URL)
dafne db generate                    # a migration of @dafne/backend-database-sales (the sales schema)
dafne db generate <package> --name x # of another schema package
dafne db migrate                     # apply every schema's migrations, in one order
```

They run the targets of `@dafne/backend-migrator` (see its README).

## Setting up an instance

```sh
dafne setup                          # asks, writes the 5 .env files, then offers services up, db create, db migrate
dafne setup --yes                    # the defaults and the current values, without asking
```

Safe to run again: only the keys it asks about change. See
[the CLI docs](../../docs/cli.md#setting-up-an-instance-dafne-setup).

## Running tasks

```sh
dafne dev                            # @dafne/auth-api, @dafne/sales-api and @dafne/sales-web in watch mode, at https://<app>.dafne.localhost
dafne dev --no-proxy                 # without the dev proxy (localhost:<port> only)
dafne dev --no-services              # without starting PostgreSQL and Redis (compose.yaml)
dafne services up | down | status | logs   # PostgreSQL and Redis alone
dafne dev @dafne/worker              # given projects
dafne test                           # every project; or dafne test @dafne/backend-customers
dafne build | lint | typecheck [projects...]
dafne run test:e2e @dafne/sales-api        # any target
dafne affected                       # lint, typecheck, test and build what changed
dafne projects -t dev                # list the projects (with a target)
```

They run `nx run-many` (with the dependencies Nx adds), with the terminal
attached. `--pick` chooses the projects from those with the target;
`--skip-nx-cache` reruns cached tasks.
