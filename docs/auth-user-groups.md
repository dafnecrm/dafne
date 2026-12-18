# User groups

The [auth app](auth.md) keeps named groups of users
(`@dafne/backend-user-groups`, `auth.user_group`,
`auth.user_group_member`), shared by every app. What a group may do is
each app's own: its permissions, by app (`auth.user_group_permission`),
which the app's API writes ([Permissions](auth-permissions.md)).

| Field | What |
| ----- | ---- |
| `name` | Unique, up to 100 characters |
| `description` | Optional |
| `allUsers` | The all-users group: no members, it applies to every user of the app reading it |
| `members` | The users in it (not for the all-users group) |

The all-users group ("Tutti gli utenti") gets every permission a migration
adds, so a new permission is open to all until an admin narrows it.
An app may use the groups otherwise too: in sales, a group decides who
can use an [AI agent](assistant.md#who-can-use-an-agent).

Deleting a group is logical: it disappears from the API, and its
permissions from every app.

## The API

| Route | Who | What |
| ----- | --- | ---- |
| `GET /user-groups[?memberId=…]` | admins | The groups (paged, filtered, sorted; `memberId`: that user's) |
| `GET /user-groups/:id` | admins | One, with its members, who created and last changed it |
| `POST /user-groups`, `PUT /user-groups/:id` | admins | Creates or replaces it with its members |
| `DELETE /user-groups/:id` | admins | Logical delete |
| `GET /me/user-groups` | signed-in users | The signed-in user's groups, by name (the all-users ones left out) |

Admins are global ones (`admin`, `super-admin`). A group's permissions
are on each app's API (`GET`/`PUT /user-groups/:id/permissions`, its
admins), so the group's page (`apps/auth/web`, `/admin/user-groups`) calls
apps/auth/api and every app's API in its `APP_API_URLS`.

## Changes apply at once

Each app caches a user's permissions for a minute, keyed by a version in
the cache every app shares (Redis at `REDIS_URL`, namespace `dafne`).
`PermissionsVersion.bump()` after any write to a group (its members here,
its permissions in an app) drops them everywhere. Without `REDIS_URL` the
auth app's cache is in memory, and the apps see the change when their
cache expires.

The session carries the ids of the user's groups (`user.groups`), so a
change of members shows on the next session read
([Sign-in and sessions](auth-sign-in.md#what-the-session-carries)).
