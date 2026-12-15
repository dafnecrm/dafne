# Dafne

Dafne is a set of business apps (the sales app is the first) built in one
monorepo: pnpm workspaces for the packages, Nx for tasks and caching, NestJS
for the backends, Next.js for the frontends, PostgreSQL with Drizzle for the data.

These pages describe **how the monorepo works**: its structure, the shared
platform (sign-in, databases, migrations, boundaries) and the `dafne` CLI.
They don't describe the features of the individual apps: for those, see each
app's `README.md`.

## How Dafne is built

🧩 **A modular monorepo.** Small libraries, grouped by area: platform,
auth, tasks, notifications, core, sales. Each area depends only on the ones
before it, and CI enforces those boundaries. Each area also has its own
PostgreSQL schema. The API contracts are Zod schemas that the backends and
the frontend share, so both sides agree on every request and response
([Monorepo structure](structure.md), [Project boundaries](boundaries.md),
[Databases and migrations](databases.md)).

🏗️ **One way to build a resource.** Every backend resource implements the same
CRUD interface. Its writes run in one transaction through hooks that other
libraries can add to. On top of that a resource can have a state machine for
its workflow, a change log, labels translated into several languages, and data
scoping, so sales reps see only their own records
([Architecture](architecture.md)).

🔐 **Shared platform services.** One sign-in app (Better Auth) serves every app,
with permissions by user group and by app. Scheduled jobs run on
BullMQ and Redis and are managed from an admin page. The platform also sends
emails, and it produces PDFs from Word templates that admins upload, through
Gotenberg ([Scheduled tasks](tasks.md), [Notifications](notifications.md),
[Documents](documents.md)).

🤖 **An AI assistant.** It is built on the Vercel AI SDK and works with
several providers (Anthropic, Ollama…). It acts through domain tools, asks
the user to confirm before it writes anything, and includes an evaluation
harness for comparing models ([The AI assistant](assistant.md),
[Sales assistant](sales-assistant.md)).

🛠️ **Tooling and operations.** The `dafne` CLI generates a resource across the
stack (table, contract, API, pages). It keeps those parts in sync when the
schema changes, and it runs the migrations and the local services.
OpenTelemetry and pino send logs, traces and browser telemetry to Grafana
(Loki, Tempo, Faro). CI checks only the projects a pull request affects
([The `dafne` CLI](cli.md), [Logs and observability](observability.md),
[CI and contributing](contributing.md)).

## Pages

### Start

| Page | What's in it |
| ---- | ------------ |
| [Getting started](getting-started.md)    | Prerequisites, step by step, every setting and its file, a second compose project, another database, Redis or Gotenberg, troubleshooting |
| [Monorepo structure](structure.md)       | `apps/` and `packages/`, every project and its role, the pnpm catalog             |
| [Build system (Nx)](nx.md)               | Projects, targets, caching, project references, packages that ship sources        |
| [Project boundaries](boundaries.md)      | Scope tags, who may depend on whom, how it is enforced                            |

### Platform: how a resource is built

| Page | What's in it |
| ---- | ------------ |
| [Architecture](architecture.md) | The big picture: the apps, shared sign-in, contracts, CRUD resources, change log, adding an app |
| [Databases and migrations](databases.md) | One schema per app, `auth`, `core`, the migrator, translated labels, deploy        |
| [Contracts](contracts.md)                | `@dafne/contracts`: a resource's schemas and types, helpers, message keys and their translation, calling the API |
| [CRUD resources](crud.md)               | `@dafne/backend-crud`: one interface, controllers and services, lists, logical deletes, write hooks |
| [State machines (FSM)](fsm.md)          | `@dafne/backend-fsm`: states, transitions, guards and hooks, wiring a machine, generating one |
| [Change log](changelog.md)              | `@dafne/backend-changelog`: turning it on, what gets logged, reading it, the partitioned table, the History sheet |
| [Logs and observability](observability.md) | Logging (pino, `createLogger`), OpenTelemetry and Grafana (Loki, Tempo, Faro), local Grafana, Grafana Cloud |

### Features: what every app shares

| Page | What's in it |
| ---- | ------------ |
| [Core data](core-data.md)                | Customers, payment terms, products, units and conversions, countries, activities: what core holds and who writes it |
| [Pricing](pricing.md)                    | Price conditions: core dimensions, priority, pricing a document's items, adding an area's dimensions |
| [Documents](documents.md)                | PDFs from Word templates admins upload: tags, languages, API, Gotenberg, giving a resource documents |
| [Notifications](notifications.md)        | Emails (Resend): the email templates admins set, variables, sending from a backend, delivery and retries, adding an event |
| [Scheduled tasks](tasks.md)             | `@dafne/backend-tasks`: `@Task` handlers, schedules (BullMQ), one run at a time, starting tasks from another backend, the admins' API |
| [The AI assistant](assistant.md)        | Providers (Anthropic, Ollama…), models, agents, toolkits, confirmations, adding a tool |

### Apps

| Page | What's in it |
| ---- | ------------ |
| [Apps](apps.md)                         | What an app is made of, how it plugs into the platform, adding an app |

### Apps › Auth

| Page | What's in it |
| ---- | ------------ |
| [The auth app](auth.md)                 | `apps/auth`: the shared sign-in, its libs, schema, startup, configuration |
| [Sign-in and sessions](auth-sign-in.md) | Email and password, verification, cookies, several frontends, what the session carries |
| [Sessions in the apps' APIs](auth-sessions.md) | `@dafne/backend-session`: the guard, decorators, the current user |
| [Users and roles](auth-users.md)        | Roles, super-admins, app access, the users' API, bans, the change log |
| [Two-factor authentication](auth-two-factor.md) | Email codes and passkeys at sign-in, set per user by admins, the code's validity, step-up next |
| [User groups](auth-user-groups.md)      | Groups, the all-users group, members, the shared cache |
| [Permissions](auth-permissions.md)      | The catalog, the groups' permissions by app, `@Can` and `<Can>`, a resource's permissions |
| [Data scope](auth-data-scope.md)        | Which records a user sees: `OWN_DATA_ROLES`, `ownDataUserId()`, `scope.ts` |

### Apps › Sales

| Page | What's in it |
| ---- | ------------ |
| [The sales app](sales.md)               | Its projects, libs, schema, roles and database role |
| [Sales data scope](sales-data-scope.md) | Which records sales reps see |
| [Quotations](sales-quotations.md)       | Fields, statuses (sending, accepting, expiring), API |
| [Sales orders](sales-orders.md)         | Fields, statuses (completing into an invoice), API |
| [Invoices](sales-invoices.md)           | Fields, partial invoices, statuses, API |
| [Sales pricing](sales-pricing.md)       | The sales order type dimension, when quotations and orders are priced, repricing |
| [Sales documents](sales-documents.md)   | The PDFs of quotations, sales orders and invoices |
| [Sales notifications](sales-notifications.md) | The sales emails: events, sending a quotation or an invoice, configuration |
| [Sales tasks](sales-tasks.md)           | `apps/sales-tasks`: its modules and tasks, adding a task, configuration, deploying |
| [Sales assistant](sales-assistant.md)   | The assistant in sales-api and sales-web, the sales tools, the seeded agent, model eval |

### CLI

| Page | What's in it |
| ---- | ------------ |
| [The `dafne` CLI](cli.md)                | Generators (`g backend-resource`, `g frontend-resource`, `g frontend-app`…), `remove backend-db-column`, `sync contract`, `sync frontend-resource`, `db` commands, task shortcuts |
| [Column tags](column-tags.md)            | `@api` and `@form` in table files: the defaults, each tag, what the syncs leave alone |
| [Recipes](workflows.md)                  | Step-by-step: add a resource and its pages, remove a column, sync the pages, a lib, an app, a frontend app or lib, a dependency |

### Contributing

| Page | What's in it |
| ---- | ------------ |
| [CI and contributing](contributing.md)   | Pull requests, CI checks, code owners, testing the CLI                            |

Planned work that isn't implemented yet is in [ROADMAP.md](../ROADMAP.md).

## Quick start

```sh
pnpm install
for dir in apps/auth apps/sales-api apps/sales-tasks apps/sales-web packages/backend/platform/migrator; do
  cp -n "$dir/.env.example" "$dir/.env"            # each app's settings
done
pnpm dafne dev                                     # PostgreSQL, Redis, database, migrations, then https://sales-web.dafne.localhost…
```

Details in [Getting started](getting-started.md).

## License

Copyright (C) 2026 Luca Lulani.

Dafne is free software, licensed under the
[GNU Affero General Public License v3.0 only](../LICENSE) (`AGPL-3.0-only`):
you may use, modify and distribute it, also commercially, provided that the
modified versions stay under the same license and that whoever runs a
modified version over a network offers its users the source code. Every
workspace package declares `"license": "AGPL-3.0-only"`, and the CLI's
templates give it to the packages they generate. Contributions are accepted
under the same license (see [CI and contributing](contributing.md)).
