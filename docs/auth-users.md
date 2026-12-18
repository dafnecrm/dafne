# Users and roles

The [auth app](auth.md) keeps the users (Better Auth's `auth.user`, with
its admin plugin) and the apps each one can use (`auth.app_access`).
`@dafne/backend-users` serves them at `/users`.

## Roles

A user's global role (`user.role`, `USER_ROLES` of `@dafne/contracts`):

| Role | What |
| ---- | ---- |
| `user` | A plain user |
| `backoffice`, `salesrep` | Plain users whose role says what they do: user pickers list them, and an app may scope their data ([Sales data scope](sales-data-scope.md)) |
| `admin` | A global admin: every app, every permission, the users and the groups |
| `super-admin` | An admin, plus the settings above them (the [AI assistant](assistant.md)'s, `@SuperAdmin()`) and impersonating admins |

**Only a super-admin grants the super-admin role or acts on a
super-admin** (changing, banning, deleting them): `superAdminGuard`, a
Better Auth hook of `@dafne/auth-options`, checks every admin endpoint.
The first super-admin comes from `SUPER_ADMIN_EMAILS` ([The auth app](auth.md#startup)).

## App access

`auth.app_access` holds one row per user and app, with the user's role in
it (`user` or `admin`). A user an admin creates from a web app gets only
that app: the frontend names itself in every call (`APP_NAME`, sent as
the `x-dafne-app` header by `@dafne/frontend-api`), and the verification
link goes back to it (its `Origin`, when it is one of
`AUTH_ALLOWED_HOSTS`; else `BETTER_AUTH_URL`), in the admin's language.
A user who signs up, or is created without an app (from `apps/auth/web`'s
users pages: its `APP_NAME` is empty, so it sends no header), gets
`DEFAULT_APPS`.
Admins give other apps on the user's page (Apps…, `PUT /users/:id/apps`),
among `APPS` of `apps/auth/api`. Global admins can use every app anyway.

The session carries the rows as `user.apps`: each app's API answers 403
to a user without its row
([Sign-in and sessions](auth-sign-in.md#what-the-session-carries)), and
each web app's `requireUser()` (`createSessionHelpers({ app: APP_NAME })`
of `@dafne/frontend-auth`) sends them to `/no-access`, which offers to
sign in with another account: the session is shared, so they stay signed
in to their own apps.

## The API

| Route | Who | What |
| ----- | --- | ---- |
| `GET /users/me` | signed-in users | The signed-in user |
| `GET /users/options[?roles=…&groupId=…]`, `/options/:id` | signed-in users | The users a picker offers (`UserSelect` of `@dafne/frontend-users`): ids, names and roles only, never banned ones in the search (e.g. `?roles=backoffice,salesrep`) |
| `GET /users`, `/users/:id` | admins | List and detail |
| `POST /users` | admins | Creates a user, unverified: they get the verification email. With `x-dafne-app`, they can use only that app |
| `GET /users/apps` | admins | The apps an admin can give (`APPS`, else `DEFAULT_APPS`) |
| `PUT /users/:id/apps` | admins | Replaces their apps and their role in each (`{ apps: [{ app, role }] }`); only a super-admin sets a super-admin's |
| `PUT /users/:id` | admins | Replaces their names and role (not the email nor the password) |
| `POST /users/:id/ban`, `/unban` | admins | A banned user can't sign in, and their sessions end |
| `PUT /users/:id/two-factor` | admins | Their [two-factor authentication](auth-two-factor.md): on or off, the channels, trusted devices |
| `DELETE /users/:id/passkeys/:passkeyId` | admins | Removes one of their passkeys (a lost device) |
| `GET`, `PUT /security-settings` | admins | The sign-in's security settings: the emailed code's validity |
| `DELETE /users/:id` | admins | Deletes them for good, with their sessions, accounts, group memberships, app access and AI conversations; their records keep no author |
| `GET /users/:id/changes` | admins | Their change log |

Admins are global ones (`ADMIN_ROLES`: `admin`, `super-admin`). Nobody
bans or deletes themselves. The writes go through Better Auth's admin
API, with the admin's request, so its checks and the super-admin guard
apply.

## Change log

Better Auth writes the users, not CrudHooks, so `@dafne/backend-auth` logs
them from its database hooks (`userChangelog`, fields in
`USER_CHANGELOG_FIELDS`): profile, email, role, ban, verification,
two-factor. The
actor is the request's user (none for a sign-up); a failure to log is
logged, not thrown ([Architecture](changelog.md)).
