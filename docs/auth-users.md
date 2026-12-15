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
it (`user` or `admin`). A new user gets `DEFAULT_APPS`; global admins can
use every app anyway. The session carries it as `user.apps`, and each
app's API answers 403 to a user without its row
([Sign-in and sessions](auth-sign-in.md#what-the-session-carries)).

## The API

| Route | Who | What |
| ----- | --- | ---- |
| `GET /users/me` | signed-in users | The signed-in user |
| `GET /users/options[?roles=…&groupId=…]`, `/options/:id` | signed-in users | The users a picker offers (`UserSelect` of `@dafne/frontend-users`): ids, names and roles only, never banned ones in the search (e.g. `?roles=backoffice,salesrep`) |
| `GET /users`, `/users/:id` | admins | List and detail |
| `POST /users` | admins | Creates a user, unverified: they get the verification email |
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
