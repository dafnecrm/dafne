[← Index](README.md)

# Getting started

This page takes you from a fresh clone to a running Dafne instance, and
says where every setting lives and what it does. The quick path is
[Step by step](#step-by-step): `pnpm install`, `pnpm dafne setup`, `pnpm
dafne dev`. The [Recipes](#recipes) cover the changes
people make most often: the services in a second compose project
(`dafne-2`), another PostgreSQL, Redis or Gotenberg, a database with
another name, user or password.

## What an instance is made of

| Part                            | In development                                   | Set by                                                     |
| ------------------------------- | ------------------------------------------------ | ---------------------------------------------------------- |
| `@dafne/sales-web` (Next.js)    | <https://sales-web.dafne.localhost>, port 4000   | `apps/sales/web/.env`                                      |
| `@dafne/sales-api` (NestJS)     | <https://sales-api.dafne.localhost>, port 3001   | `apps/sales/api/.env`                                      |
| `@dafne/sales-tasks` (NestJS)   | <https://sales-tasks.dafne.localhost>, port 3002 | `apps/sales/tasks/.env`                                    |
| `@dafne/auth-web` (Next.js)     | <https://auth.dafne.localhost>, port 4001        | `apps/auth/web/.env`                                       |
| `@dafne/auth-api` (NestJS)      | <https://auth-api.dafne.localhost>, port 3000    | `apps/auth/api/.env`                                       |
| PostgreSQL 18                   | `db.dafne.localhost:5432`                        | `DATABASE_URL` (apps), `MIGRATIONS_DATABASE_URL` (migrator) |
| Redis 8                         | `redis.dafne.localhost:6379`                     | `REDIS_URL` (auth, sales-api, sales-tasks)                 |
| Gotenberg 8 (DOCX → PDF)        | `gotenberg.dafne.localhost:3100`                 | `GOTENBERG_URL` (sales-api)                                |
| Grafana stack (optional)        | `otel.dafne.localhost:3200` / `:4318`, `faro.dafne.localhost:12347` | `OTEL_EXPORTER_OTLP_ENDPOINT`, `FARO_URL`  |

One PostgreSQL database (`dafne` by default) holds every schema: `auth`,
`core`, `sales`, `changelog`, `tasks`, `notifications`
([Databases and migrations](databases.md)). The services come from
`compose.yaml` and run in Docker; the apps run on your machine, in watch
mode, under `pnpm dafne dev`.

## Prerequisites

| Tool | Version | Check | Notes |
| ---- | ------- | ----- | ----- |
| Node.js | ≥ 26 (`engines` in the root `package.json`) | `node -v` | The CLI runs its TypeScript sources directly (type stripping). |
| pnpm | 12.16.1 (`packageManager`) | `pnpm -v` | pnpm 12 switches to it on its own; from an older pnpm: `npx pnpm@12.16.1 self-update`. |
| Docker | Compose v2 | `docker compose version` | Or [OrbStack](https://orbstack.dev) on macOS, lighter than Docker Desktop. Optional if you bring your own services ([Without Docker](#without-docker)). |
| mkcert | any | `mkcert -help` | Optional: HTTPS for `*.dafne.localhost` (`brew install mkcert`). Without it the dev proxy serves `http://`. |

Dependencies allowed to run install scripts are listed in `allowBuilds`
(`pnpm-workspace.yaml`): `pnpm install` fails on a new one until `pnpm
approve-builds` adds it.

## Step by step

### 1. Install

From the root, once for every project (there is a single `pnpm-lock.yaml`):

```sh
pnpm install
```

### 2. Configure the instance: `pnpm dafne setup`

Each app reads its own `.env` (ignored by git), made from its
`.env.example`. `pnpm dafne setup` writes the 5 of them for you, from a few
questions, and can then start the services, create the database and
migrate it:

```sh
pnpm dafne setup          # asks
pnpm dafne setup --yes    # takes the defaults (and the current values), asks nothing
```

1. **Checks** Node (≥ 26: it stops otherwise), Docker and mkcert, with a
   one-line fix for what's missing.
2. **Asks:**

   | Question | Default | Written to |
   | -------- | ------- | ---------- |
   | Services: Docker (`compose.yaml`) or your own | Docker | |
   | Own services only: PostgreSQL superuser URL, Redis URL, Gotenberg URL | the compose ones | `ADMIN_DATABASE_URL` (migrator), `REDIS_URL` (auth, sales-api, sales-tasks), `GOTENBERG_URL` (sales-api) |
   | Database name, owner, owner's password | `dafne`, `dafne`, `secret` | `DATABASE_URL` (auth, sales-api, sales-tasks) and `MIGRATIONS_DATABASE_URL` (migrator): one URL, on the superuser URL's server |
   | Admin email and password | `admin@example.com`, `change-me` | `ADMIN_EMAIL`, `ADMIN_PASSWORD` (auth): the first user, created already verified, you sign in with it |
   | Make the admin a super-admin | yes | `SUPER_ADMIN_EMAILS` (auth): needed to set up [the AI assistant](assistant.md) |
   | Resend API key | none: `re_xxx` stays | `RESEND_API_KEY` (auth, sales-tasks) |

   It also generates `BETTER_AUTH_SECRET` (auth) while it is still the
   example's placeholder. Passwords are asked hidden; an empty answer
   keeps the current one.
3. **Shows what it will write**, file by file (created or updated, and the
   keys that change; passwords, keys and secrets hidden), and writes after
   you confirm.
4. **Offers the next steps**, one by one: start the services (Docker only:
   `pnpm dafne services up`), create the database and its owner (`pnpm
   dafne db create`), apply the migrations (`pnpm dafne db migrate`).
   It stops at the first that fails.

What it leaves alone: a missing file is created from its `.env.example`;
in an existing one only the keys above change, every other value and
comment stays. The current files are the next run's defaults, so
running it again is safe: with the same answers it changes nothing ("The
.env files are up to date."). Choosing Docker after your own services puts
the compose URLs back. The other settings (ports, app URLs, the assistant,
telemetry, logs) keep the example's values: change them by hand
([Configuration](#configuration)).

Without a terminal (e.g. in a script) it runs as with `--yes`. Ctrl+C
stops it; what it wrote stays.

**By hand instead.** Copy the examples, which already point at the
services of `compose.yaml`:

```sh
for dir in apps/auth/api apps/auth/web apps/sales/api apps/sales/tasks apps/sales/web packages/backend/platform/migrator; do
  cp -n "$dir/.env.example" "$dir/.env"
done
```

then review the values setup would ask for: `ADMIN_EMAIL` /
`ADMIN_PASSWORD`, `BETTER_AUTH_SECRET` (any string of 32+ characters,
`openssl rand -base64 32`), `SUPER_ADMIN_EMAILS` (all in `apps/auth/.env`).
`RESEND_API_KEY` must not be empty (the apps refuse to start): the
placeholder `re_xxx` is enough to sign in as the admin, a real
[Resend](https://resend.com) key is needed to send verification emails
(new users) and the apps' emails.

### 3. Trust the dev certificate (once, optional)

```sh
mkcert -install
```

### 4. Start everything

```sh
pnpm dafne dev
```

In order, `dafne dev`:

1. **starts the services** of `compose.yaml` (`docker compose up -d --wait`:
   PostgreSQL, Redis, Gotenberg), skipping those already running and those
   whose port another server holds;
2. **starts the dev proxy** on ports 443/80, which serves each app at
   `https://<app>.dafne.localhost` ([The dev proxy](cli.md#the-dev-proxy));
3. **runs `migrate:dev`** (`@dafne/backend-migrator`) before the APIs: if the
   database or its owner is missing it creates them (as `pnpm dafne db
   create`, with `ADMIN_DATABASE_URL`), then applies every pending migration;
4. **starts the apps** (`@dafne/auth-api`, `@dafne/auth-web`,
   `@dafne/sales-api`, `@dafne/sales-tasks`, `@dafne/sales-web`) in watch
   mode. On startup
   `apps/auth/api` creates the admin user.

<https://dafne.localhost> lists the running apps (Nx's terminal UI hides
the URLs printed before it).

### 5. Sign in

Open <https://sales-web.dafne.localhost>: it sends you to the central
sign-in, <https://auth.dafne.localhost>. Sign in with `ADMIN_EMAIL` /
`ADMIN_PASSWORD`, and it brings you back. Use the `*.dafne.localhost` URLs,
not `localhost:4000`: the session cookie belongs to `dafne.localhost`
(`COOKIE_DOMAIN`), which every app shares.

### 6. Stop

`Ctrl+C` stops the apps and the proxy. The services keep running (and
keep their data, in Docker volumes) for the next time:

```sh
pnpm dafne services status   # what runs, ports and health
pnpm dafne services down     # stop them (the data stays)
pnpm dafne services down -v  # stop them and delete the data
```

## The same steps one by one

What `dafne setup` and `dafne dev` do by themselves, by hand: e.g. to
check each step, or on a server you run yourself.

```sh
pnpm dafne setup                    # the .env files (answer no to the steps it offers, or copy the examples)
pnpm dafne services up              # PostgreSQL, Redis, Gotenberg (--telemetry: the Grafana stack too)
pnpm dafne db create                # the database and its owner, from MIGRATIONS_DATABASE_URL, as ADMIN_DATABASE_URL
pnpm dafne db migrate               # every schema's pending migrations
pnpm dafne dev --no-services        # the apps only
pnpm dafne dev @dafne/auth-api @dafne/sales-api   # only some apps
```

## Configuration

### Where settings live, and which wins

| Process | Reads | How |
| ------- | ----- | --- |
| `apps/auth/api`, `apps/sales/api`, `apps/sales/tasks` | their own `.env` | Nest's `ConfigModule` (`envFilePath: ['.env']`) |
| `apps/sales/web` | `apps/sales/web/.env` | Next.js (`FARO_URL` and `NEXT_PUBLIC_*` when the app is built) |
| `@dafne/backend-migrator` (`dafne db create / migrate`, `migrate:dev`) | `packages/backend/platform/migrator/.env` | `process.loadEnvFile` |
| `dafne` CLI and `docker compose` (`COMPOSE_PROJECT_NAME`, `DAFNE_*`) | **the shell only** | `process.env`; no file is read |

Everywhere, **a variable set in the shell wins over the `.env` file**, and
the file over the code's default. So a one-off change needs no edit:

```sh
MIGRATIONS_DATABASE_URL=postgres://crm:s3cret@db.dafne.localhost:5432/scratch pnpm dafne db migrate
```

A variable set that way reaches **every** process `dafne dev` starts: fine
for `DAFNE_*`, but a `DATABASE_URL` in the shell would point every app at
the same URL. For lasting changes, edit the `.env` files.

For the CLI's variables, `export` them in the shell, or keep them in an
`.envrc` with [direnv](https://direnv.net) (git-ignore it). Don't put them
in a `.env` at the root: the CLI doesn't read it, and it isn't git-ignored.

### `apps/auth/api/.env`

| Variable | Default (example) | What it does |
| -------- | ----------------- | ------------ |
| `PORT` | `3000` | The port it listens on. The apps' `AUTH_URL` points here, and so does the dev proxy (`"dafne": { "dev" }` in its `package.json`): change them together. |
| `DATABASE_URL` | `postgres://dafne:secret@db.dafne.localhost:5432/dafne` | The Dafne database. In development the owner (the role of `MIGRATIONS_DATABASE_URL`); in production its own role, `dafne_auth` ([Roles and grants](databases.md#roles-and-grants)). |
| `REDIS_URL` | `redis://redis.dafne.localhost:6379` | The cache it shares with the apps: the **same** Redis as theirs, so a change to a user group applies at once. Empty: in memory (the apps see changes within a minute). |
| `BETTER_AUTH_SECRET` | placeholder | Signs sessions and tokens; 32+ characters. |
| `AUTH_ALLOWED_HOSTS` | `*.dafne.localhost,localhost:4000` | The frontends' hosts (comma-separated, wildcards): each proxies `/api/auth` here, and its email links go back to it. `dafne dev` adds the hosts it serves. |
| `BETTER_AUTH_URL` | `https://auth.dafne.localhost` | Public URL of the email links when the request has no allowed host. `https://` makes the cookie secure. |
| `AUTH_WEB_URL` | `https://auth.dafne.localhost` | The central sign-in (auth-web): the verification links of the users admins create land on its `/verify-email`. |
| `TRUSTED_ORIGINS` | empty | Other origins allowed to call it. |
| `COOKIE_DOMAIN` | `dafne.localhost` | Parent domain of the apps, so they share the session cookie; required by the central sign-in, on another host. Empty: this host only. |
| `PASSKEY_RP_ID` | empty | The passkeys' domain ([Two-factor authentication](auth-two-factor.md)). Empty: `COOKIE_DOMAIN`. |
| `DEFAULT_APPS` | `sales` | Apps a user who signs up can use from the start (one created from a web app gets that app). |
| `APPS` | `sales` | Every app: those an admin can give a user. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | `admin@example.com` / `change-me` | The admin created on startup, if missing (also `ADMIN_FIRSTNAME`, `ADMIN_LASTNAME`). |
| `SUPER_ADMIN_EMAILS` | empty | Existing users made super-admin on startup. |
| `RESEND_API_KEY` | `re_xxx` | Required. Sends the verification and two-factor emails. |
| `MIGRATE_ON_START`, `MIGRATIONS_DATABASE_URL` | `false`, empty | Production only: migrate before starting ([Migrations in production](databases.md#migrations-in-production)). Off in development, where `dafne dev` migrates. |
| `LOG_*`, `OTEL_EXPORTER_OTLP_ENDPOINT` | empty | Logs and telemetry ([Logs and observability](observability.md)). |

### `apps/sales/api/.env`

| Variable | Default (example) | What it does |
| -------- | ----------------- | ------------ |
| `PORT` | `3001` | Its port (`BACKEND_URL` of sales-web and its dev route point here). |
| `DATABASE_URL` | as auth's | The Dafne database (production: `dafne_sales`, [The sales app](sales.md#database-role)). |
| `AUTH_URL` | `http://localhost:3000` | `apps/auth/api`, asked for the session of each request. |
| `REDIS_URL` | `redis://redis.dafne.localhost:6379` | The cache (in memory if empty) and the queues it enqueues to (tasks, emails): the same Redis as sales-tasks. |
| `GOTENBERG_URL` | `http://gotenberg.dafne.localhost:3100` | Converts the documents to PDF ([Documents](documents.md)). Only PDF downloads need it. |
| `EMAIL_TEMPLATE_QUOTATION_SENT` | empty | Fallback Resend template; the ones set in Settings → Email templates come first. |
| `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `ASSISTANT_RATE_LIMIT` | empty, `30` | The AI assistant ([The AI assistant](assistant.md)). |
| `MIGRATE_ON_START`, `MIGRATIONS_DATABASE_URL`, `LOG_*`, `OTEL_*` | | As in auth. |

### `apps/sales/tasks/.env`

| Variable | Default (example) | What it does |
| -------- | ----------------- | ------------ |
| `PORT` | `3002` | Its port (`TASKS_URL` of sales-web points here). |
| `DATABASE_URL` | as auth's | The Dafne database (its role is sales-api's). |
| `AUTH_URL` | `http://localhost:3000` | `apps/auth/api`, for the admins' API. |
| `REDIS_URL` | `redis://redis.dafne.localhost:6379` | The queues (BullMQ): **required**, the same Redis as sales-api. Empty: `redis://localhost:6379`. |
| `TASKS_CONCURRENCY`, `TASKS_RETENTION_DAYS` | `4`, `30` | Runs at once per instance; days runs are kept ([Scheduled tasks](tasks.md)). |
| `RESEND_API_KEY` | `re_xxx` | Required: the emails' worker sends with it. |
| `EMAIL_FROM`, `EMAIL_TEMPLATE_*`, `NOTIFICATIONS_RETENTION_DAYS` | empty, `90` | Sender, fallback templates, days the emails' records are kept ([Notifications](notifications.md)). |
| `MIGRATE_ON_START`, `MIGRATIONS_DATABASE_URL`, `LOG_*`, `OTEL_*` | | As in auth. |

### `apps/auth/web/.env`

| Variable | Default (example) | What it does |
| -------- | ----------------- | ------------ |
| `AUTH_URL` | `http://localhost:3000` | apps/auth/api: `/api/auth` is proxied there. |
| `APP_URL` | `https://auth.dafne.localhost` | Its public URL: one of auth's `AUTH_ALLOWED_HOSTS`, and the apps' `AUTH_WEB_URL`. |
| `REDIRECT_HOSTS` | `*.dafne.localhost` | The apps' hosts: the only ones sign-in goes back to ([Central sign-in](auth-sign-in.md#central-sign-in)). |
| `APP_URLS` | `sales=https://sales-web.dafne.localhost` | The apps its home and its user menu list, by their name in `app_access`. |
| `COOKIE_DOMAIN` | `dafne.localhost` | As in sales-web. |
| `LOG_LEVEL`, `NEXT_PUBLIC_LOG_LEVEL`, `OTEL_EXPORTER_OTLP_ENDPOINT`, `FARO_URL`, `FARO_SAMPLE_RATE` | | As in sales-web. |

### `apps/sales/web/.env`

| Variable | Default (example) | What it does |
| -------- | ----------------- | ------------ |
| `BACKEND_URL` | `http://localhost:3001` | sales-api, for the server-side calls (straight to the port, not through the proxy). |
| `TASKS_URL` | `http://localhost:3002` | sales-tasks (Admin › Tasks). |
| `APP_URLS` | `sales=https://sales-web.dafne.localhost` | The apps the user menu switches to, as in auth-web. |
| `AUTH_URL` | `http://localhost:3000` | apps/auth/api: `/api/auth` is proxied there. |
| `AUTH_WEB_URL` | `https://auth.dafne.localhost` | The central sign-in: signed-out users go to its `/sign-in`, and come back. |
| `APP_URL` | `https://sales-web.dafne.localhost` | This app's public URL: must be one of auth's `AUTH_ALLOWED_HOSTS` (or `TRUSTED_ORIGINS`). |
| `APP_NAME` | `sales` | This app's name in `app_access`: only its users get in, and a user created here can use only it. |
| `COOKIE_DOMAIN` | `dafne.localhost` | The apps' parent domain, as auth's: the language chosen (`NEXT_LOCALE` cookie) is saved there, the same in every app. Empty: this host only. |
| `LOG_LEVEL`, `NEXT_PUBLIC_LOG_LEVEL` | empty | Server and browser log levels. |
| `OTEL_EXPORTER_OTLP_ENDPOINT`, `FARO_URL`, `FARO_SAMPLE_RATE` | commented | Server and browser telemetry ([Logs and observability](observability.md)). |

### `packages/backend/platform/migrator/.env`

| Variable | Default (example) | What it does |
| -------- | ----------------- | ------------ |
| `MIGRATIONS_DATABASE_URL` | `postgres://dafne:secret@db.dafne.localhost:5432/dafne` | The database **and its owner**: `db migrate` connects with it, and `db create` creates exactly what it names (database `dafne`, role `dafne`, password `secret`). |
| `ADMIN_DATABASE_URL` | `postgres://postgres:secret@db.dafne.localhost:5432/postgres` | A superuser (or a role with `CREATEDB` and `CREATEROLE`), only to create them: `db create`, and `dafne dev` when they're missing. Compose's superuser is `postgres` / `secret` (`compose.yaml`). |

### CLI and compose variables (shell only)

| Variable / option | Default | What it does |
| ----------------- | ------- | ------------ |
| `COMPOSE_PROJECT_NAME` | `dafne` (`name:` in `compose.yaml`) | The compose project: container names (`dafne-db-1`) and volumes (`dafne_db`). Another name, another set of services with its own data ([recipe](#services-in-a-second-compose-project-dafne-2)). |
| `DAFNE_DB_PORT`, `DAFNE_REDIS_PORT`, `DAFNE_GOTENBERG_PORT` | `5432`, `6379`, `3100` | The ports the services are published on (loopback only). `dafne dev` also checks them to skip a port another server holds. |
| `DAFNE_GRAFANA_PORT`, `DAFNE_OTLP_PORT`, `DAFNE_FARO_PORT`, `DAFNE_ALLOY_PORT` | `3200`, `4318`, `12347`, `12345` | The Grafana stack's ports. |
| `DAFNE_TELEMETRY=true` | off | Same as `--telemetry`: start the Grafana stack too. |
| `DAFNE_PROXY_PORT` | 443 (or 80), then the first free from 8443 (8080) | A fixed port for the dev proxy. |
| `dafne dev --no-services` | | Don't start the compose services. |
| `dafne dev --no-proxy` / `--no-https` | | No proxy (only `localhost:<port>`) / plain HTTP. |
| `dafne dev --pick` | | Choose the apps to start. |

### Settings that must agree

- **The database**: `DATABASE_URL` in auth, sales-api and sales-tasks, and
  `MIGRATIONS_DATABASE_URL` in the migrator, name the same database (in
  development also the same user).
- **Redis**: `REDIS_URL` is the same in auth, sales-api and sales-tasks:
  sales-api enqueues the jobs sales-tasks runs, and the cache is shared.
- **The apps' ports**: each app's `PORT`, the `AUTH_URL` / `BACKEND_URL` /
  `TASKS_URL` that point at it, and its `"dafne": { "dev": { "port" } }`
  (sales-web: `next dev --port 4000` in its `package.json`).
- **The frontend's host**: sales-web's `APP_URL` is in auth's
  `AUTH_ALLOWED_HOSTS`, under auth's `COOKIE_DOMAIN`; the web apps'
  `COOKIE_DOMAIN` is auth's, so they share the language.
- **The service ports**: a `DAFNE_*_PORT` and the port in the URLs that
  use it.

## Recipes

### Services in a second compose project (`dafne-2`)

E.g. a second set of data next to the usual one, or Dafne next to another
project's containers. The compose project name gives the containers and
volumes their names; the ports must differ from the first project's (on
the same ports, `dafne dev` would find them taken and start nothing).

1. In the shell (or in `.envrc`), for **every** command of this instance:

   ```sh
   export COMPOSE_PROJECT_NAME=dafne-2
   export DAFNE_DB_PORT=5433 DAFNE_REDIS_PORT=6380 DAFNE_GOTENBERG_PORT=3101
   # with the Grafana stack: DAFNE_GRAFANA_PORT=3201 DAFNE_OTLP_PORT=4319 DAFNE_FARO_PORT=12348 DAFNE_ALLOY_PORT=12346
   ```

2. Point the `.env` files at those ports:

   | File | Change |
   | ---- | ------ |
   | `packages/backend/platform/migrator/.env` | `MIGRATIONS_DATABASE_URL=…@db.dafne.localhost:5433/dafne`, `ADMIN_DATABASE_URL=…@db.dafne.localhost:5433/postgres` |
   | `apps/auth/.env`, `apps/sales/api/.env`, `apps/sales/tasks/.env` | `DATABASE_URL=…:5433/dafne`, `REDIS_URL=redis://redis.dafne.localhost:6380` |
   | `apps/sales/api/.env` | `GOTENBERG_URL=http://gotenberg.dafne.localhost:3101` |

3. Start: `pnpm dafne dev`. It starts `dafne-2-db-1`, `dafne-2-redis-1`,
   `dafne-2-gotenberg-1`, creates the database in them and migrates it.

Without the variables, `dafne services status | logs | down` reach the
`dafne` project, not `dafne-2`. Its data lives in the `dafne-2_db` and
`dafne-2_redis` volumes; `pnpm dafne services down -v` (with the variables
set) deletes them. The two projects can run at once, but **one set of apps
at a time**: the apps' ports (3000, 3001, 3002, 4000) are fixed, so
switching instance means stopping `dafne dev` and starting it with the
other `.env` values.

A sample `.envrc` (direnv) for a worktree that always uses `dafne-2`:

```sh
export COMPOSE_PROJECT_NAME=dafne-2
export DAFNE_DB_PORT=5433 DAFNE_REDIS_PORT=6380 DAFNE_GOTENBERG_PORT=3101
```

### Another PostgreSQL server

E.g. Postgres.app, a server on the network, a managed database.

**With setup:** `pnpm dafne setup`, choose "My own PostgreSQL, Redis and
Gotenberg" and give that server's superuser URL (with `?sslmode=require`
for TLS): it writes the URLs below and creates the database there. By
hand:

1. Migrator (`packages/backend/platform/migrator/.env`): the database and
   owner you want in `MIGRATIONS_DATABASE_URL`, a superuser of that server
   in `ADMIN_DATABASE_URL`.
2. `DATABASE_URL` in `apps/auth/api`, `apps/sales/api` and `apps/sales/tasks`:
   the same database (in production, each app's own role:
   [Roles and grants](databases.md#roles-and-grants)).
3. TLS: add it to the URLs, e.g. `?sslmode=require`.
4. `pnpm dafne db create` (or let `dafne dev` create it), then `pnpm
   dafne dev --no-services`, or plain `pnpm dafne dev`: a server already on
   port 5432 is left alone, and Redis and Gotenberg still start in Docker.

The server needs PostgreSQL ≥ 15 (18 in development) and ICU (for the
database's collation).

### A database with another name, user or password

`db create` creates exactly what `MIGRATIONS_DATABASE_URL` names:

```text
postgres://crm:s3cret@db.dafne.localhost:5432/dafne_test
           │   │                              └ database dafne_test
           │   └ its password
           └ the owner role (LOGIN), created if missing
```

**With setup:** run `pnpm dafne setup` again and answer the database
name, owner and password: it builds the URL (password URL-encoded), puts
it in the 4 files and offers `db create` and `db migrate`. By hand:

1. Set that URL as `MIGRATIONS_DATABASE_URL` in the migrator's `.env`.
2. `pnpm dafne db create`. It prints what it created and what existed.
3. Put the same URL in `DATABASE_URL` of auth, sales-api and sales-tasks.
4. `pnpm dafne db migrate`, or just `pnpm dafne dev`.

Good to know:

- Running it again changes nothing. **A role that exists keeps its
  password**: to change it, `ALTER ROLE crm PASSWORD '…'` as a superuser.
- Special characters in the password are URL-encoded (`@` → `%40`).
- Options: `--admin-url <url>` (instead of `ADMIN_DATABASE_URL`),
  `--icu-locale <locale>` (sorting, default `und`), `--locale <locale>`
  (`LC_COLLATE` / `LC_CTYPE`, default `C.UTF-8`).
- The admin can be a role with `CREATEDB` and `CREATEROLE` instead of a
  superuser.
- To create them by hand instead, the SQL is in
  [Creating the database](databases.md#creating-the-database).
- One-off, without editing the file: `MIGRATIONS_DATABASE_URL=… pnpm dafne
  db create`.

Several databases on one server (e.g. `dafne` and `dafne_test`) work the
same way: one `db create` per URL, and the apps' `.env` choose which one
they use.

### Another Redis

`pnpm dafne setup` with your own services asks for it. By hand: `REDIS_URL` in `apps/auth/api`, `apps/sales/api` and `apps/sales/tasks`, the
same in all three: `redis://[:password@]host:port[/db]`, `rediss://` for
TLS (e.g. `redis://:s3cret@cache.internal:6379/2`). A server already on
port 6379 is left alone by `dafne dev`. Without `REDIS_URL` the cache is in
memory, but the scheduled tasks and the emails need Redis (they fall back
to `redis://localhost:6379`).

### Another Gotenberg

`GOTENBERG_URL` in `apps/sales/api/.env` (`pnpm dafne setup` asks for it with your own services). Only PDF downloads need it.

### With the Grafana stack

```sh
pnpm dafne dev --telemetry       # or DAFNE_TELEMETRY=true
```

and uncomment `OTEL_EXPORTER_OTLP_ENDPOINT` in the APIs' `.env` (and
`FARO_URL` in sales-web's). Grafana is at <http://otel.dafne.localhost:3200>.
See [Logs and observability](observability.md), also for Grafana Cloud.

### Without Docker

Install PostgreSQL (≥ 15), Redis and, for PDFs, Gotenberg yourself; point
the `.env` files at them as in the recipes above, then:

```sh
pnpm dafne db create
pnpm dafne dev --no-services
```

`dafne dev` without Docker running warns and goes on, using what the
`.env` files point to.

### A clean start

```sh
pnpm dafne services down -v   # deletes the compose data (database, Redis)
pnpm dafne dev                # recreates the database, migrates, recreates the admin
```

On your own server: `DROP DATABASE dafne;` (as a superuser), then `pnpm
dafne db create`.

## Troubleshooting

| Symptom | Cause, fix |
| ------- | ---------- |
| `Not started: db (port 5432 is another server's)` | Another PostgreSQL (e.g. Postgres.app) holds the port. Stop it, use it ([Another PostgreSQL server](#another-postgresql-server)), or move the container (`DAFNE_DB_PORT=5433` and the URLs). |
| `Docker isn't running: the apps use the database and Redis of their .env` | Start Docker / OrbStack, or bring your own services ([Without Docker](#without-docker)). |
| `Migrations skipped: MIGRATIONS_DATABASE_URL is not set` | `packages/backend/platform/migrator/.env` is missing: `pnpm dafne setup` (or copy it from `.env.example`). |
| `password authentication failed for user "…"` | The role existed with another password (`db create` leaves it as it is): `ALTER ROLE … PASSWORD '…'`, or fix the URL. |
| The apps can't reach `db.dafne.localhost` | `*.localhost` resolves to this machine by itself; a VPN or a custom DNS may break it: use `localhost` in the URLs. |
| Sign-in doesn't stick on `localhost:4000` | The cookie belongs to `dafne.localhost`: use <https://sales-web.dafne.localhost>. |
| The browser warns about the certificate | `mkcert -install` once, then restart the browser. |
| `https://…` fails, `http://` works | mkcert isn't installed: the proxy serves HTTP only. |
| The URLs are on `:8443` | Something else holds port 443; `DAFNE_PROXY_PORT` fixes the port ([The dev proxy](cli.md#the-dev-proxy)). |
| `dafne services status` shows nothing | It looks at the compose project of `COMPOSE_PROJECT_NAME` (default `dafne`): set the same one the services were started with. |

## Everyday commands

```sh
pnpm build | test | lint | typecheck    # every project
pnpm affected                           # only what changed (as CI does)
pnpm nx test @dafne/sales-api           # one target of one project
pnpm dafne test @dafne/backend-customers
pnpm graph                              # the Nx project graph in the browser
```

## See also

- [The `dafne` CLI](cli.md)
- [Monorepo structure](structure.md)
- [Databases and migrations](databases.md)
- [Logs and observability](observability.md)
