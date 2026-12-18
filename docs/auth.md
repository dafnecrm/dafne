# The auth app

The `auth` area's two apps sign users in for every Dafne app.
`apps/auth/api` (`@dafne/auth-api`, the auth API) runs
[Better Auth](https://www.better-auth.com) (`/api/auth/*`), and serves the
users (`/users`), the apps each one can use (`app_access`) and the user
groups (`/user-groups`), on the `auth` schema. It is the only app that runs
Better Auth and writes that schema.

```
browser ──► auth-web (sign-in, account) ──/api/auth/*──► apps/auth/api ──► auth schema
   │            ▲ signed out: /sign-in?redirect=…            ▲
   └──────► sales-web ──/api/auth/*───────────────────────────┘
                    └─ data ───────► sales-api ──► sales, core schemas (FK → auth.user)
                                       └─ session? ─► apps/auth/api
```

- **The frontends proxy `/api/auth/*` to it** (`next.config.ts`), so the
  session cookie belongs to the frontend's origin
  ([Sign-in and sessions](auth-sign-in.md)).
- **The apps' APIs never run Better Auth**: `@dafne/backend-session`
  (`SessionModule.forRoot({ app })`) asks it for each cookie's session,
  which carries the user's apps and groups
  ([Sessions in the apps' APIs](auth-sessions.md)).
- **`apps/auth/web` (`@dafne/auth-web`) holds the sign-in pages** and the
  account, once for every app, at `https://auth.dafne.localhost`: sign-in,
  sign-up, email verification, the second factor, the profile, avatar,
  passkeys and password, and a home listing the user's apps. An app sends
  its signed-out users to `/sign-in?redirect=<the page>`, and auth-web
  sends them back once signed in ([Central sign-in](auth-sign-in.md#central-sign-in)).
- **auth-web also holds the admin pages** of what every app shares, for
  global admins: users, user groups and the security settings
  (`/admin/users`, `/admin/user-groups`, `/admin/security-settings`), from
  `@dafne/frontend-users` and `@dafne/frontend-user-groups`. They call the
  auth API from the server with `authFetch` (`AUTH_URL`), and each app's
  API for its part of the groups' permissions (`appFetch`, `APP_API_URLS`,
  [Permissions](auth-permissions.md#groups-and-their-permissions)). The
  apps' sidebars link there, with a way back (`authWebUrl`). An app's
  frontend keeps `/no-access` (signed in, but not one of the app's users).

The auth API has no feature code of its own: `AuthModule` (`src/auth.module.ts`)
composes the auth area's libs.

| Lib | What |
| --- | ---- |
| `@dafne/backend-auth` | Better Auth (`createAuth`, `BetterAuthModule`), `AuthService` (the first admin, super-admins, creating users), the users' change log, [two-factor authentication](auth-two-factor.md) |
| `@dafne/backend-users` | The users' API (`/users`, [Users and roles](auth-users.md)) and the security settings (`/security-settings`) |
| `@dafne/backend-user-groups` | The groups' API (`/user-groups`, `/me/user-groups`, [User groups](auth-user-groups.md)), `PermissionsVersion` |
| `@dafne/backend-database-auth` | The `auth` schema: Better Auth's tables, `app_access`, `user_group*`, migrations |
| `@dafne/auth-options` | The Better Auth options the frontend shares: name fields, admin plugin and roles, the super-admin guard, the two-factor plugin's options and fields |

## The `auth` schema

| Table | What |
| ----- | ---- |
| `user`, `session`, `account`, `verification` | Better Auth's (with `firstname`, `lastname`, `role`, `banned`, `two_factor_*`…) |
| `passkey`, `two_factor` | The passkeys users enroll; the twoFactor plugin's table (unused: no TOTP apps) ([Two-factor authentication](auth-two-factor.md)) |
| `setting` | Settings admins change from the app, by key (`security`: the emailed code's validity) |
| `app_access` | Which user can use which app, and with which role (`user_id`, `app`, `role`) |
| `user_group`, `user_group_member` | The user groups and their members |
| `user_group_permission` | The groups' permissions, by app (written by each app's API) |

The other schemas point to `auth.user` (`created_by_id`…), never the other
way ([Databases](databases.md)).

## Startup

- **The first admin**: `ADMIN_EMAIL` / `ADMIN_PASSWORD` (and
  `ADMIN_FIRSTNAME`, `ADMIN_LASTNAME`, default "Admin User") make a global
  admin, verified, if they don't exist.
- **Super-admins**: the users of `SUPER_ADMIN_EMAILS` who exist get the
  role (only a super-admin can grant it from the UI); missing ones get it
  on a later start.
- Migrations with `MIGRATE_ON_START=true` (all schemas, as every app).
- `bodyParser: false` (`main.ts`): Better Auth reads the raw body.
- `GET /` is a public health check; every other route needs a session
  (Better Auth's guard; public ones are `@AllowAnonymous()`).

## Configuration

`apps/auth/.env.example`:

| Variable | What |
| -------- | ---- |
| `PORT` | 3000 (`https://auth-api.dafne.localhost` under `dafne dev`; `auth.dafne.localhost` is auth-web) |
| `DATABASE_URL` | The Dafne database: its owner in development, `dafne_auth` in production ([Roles and grants](databases.md#roles-and-grants)) |
| `REDIS_URL` | The cache the apps share: a group change drops their cached permissions at once (without it, within a minute) |
| `BETTER_AUTH_SECRET` | Better Auth's secret (32+ characters) |
| `AUTH_ALLOWED_HOSTS` | The frontends' hosts (wildcards allowed): each one's email links go back to it; trusted origins too |
| `BETTER_AUTH_URL` | The public URL of the links when the request has no allowed host (auth-web's); `https://` makes the cookie secure |
| `AUTH_WEB_URL` | auth-web's public URL: the verification links of the users admins create land on its `/verify-email`, whichever app asked; a trusted origin too |
| `TRUSTED_ORIGINS` | Other origins allowed to call it |
| `COOKIE_DOMAIN` | The apps' parent domain, so they share the session cookie |
| `PASSKEY_RP_ID` | The passkeys' relying party (default `COOKIE_DOMAIN`, else the host of `BETTER_AUTH_URL`) |
| `DEFAULT_APPS` | The apps a user who signs up (or is created without an app) can use (`app_access`), e.g. `sales` |
| `APPS` | Every app, the ones an admin can give a user, e.g. `sales,hr` (default `DEFAULT_APPS`) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | The first admin |
| `SUPER_ADMIN_EMAILS` | Users made super-admin on startup |
| `RESEND_API_KEY` | The verification emails and the sign-in codes |
| `MIGRATE_ON_START`, `MIGRATIONS_DATABASE_URL` | Migrations on startup |
| `LOG_*`, `OTEL_EXPORTER_OTLP_*` | [Logs and observability](observability.md) |

## Its pages

| Page | What |
| ---- | ---- |
| [Sign-in and sessions](auth-sign-in.md) | Email and password, verification, cookies, several frontends, what the session carries |
| [Sessions in the apps' APIs](auth-sessions.md) | How an app's API checks sessions: the guard, decorators, the current user |
| [Users and roles](auth-users.md) | Roles, admins and super-admins, app access, the users' API, bans, the change log |
| [Two-factor authentication](auth-two-factor.md) | The second factor at sign-in: email codes and passkeys, what admins set, the next step (step-up) |
| [User groups](auth-user-groups.md) | Groups, the all-users group, members, the shared cache |
| [Data scope](auth-data-scope.md) | Which records a user sees, and how a service applies it |
| [Permissions](auth-permissions.md) | The catalog, the groups' permissions by app, `@Can` and `<Can>`, a resource's permissions |
