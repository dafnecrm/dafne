# Permissions

What a user may **write** (create, edit, delete, plus actions such as an
order's status) comes from their [user groups](auth-user-groups.md)'
permissions; reading stays open to every user of the app. Admins (global,
or `admin` in the app) can do everything.

| Piece | What |
| ----- | ---- |
| `PERMISSIONS` (`packages/contracts/src/auth/permissions.ts`) | The catalog: subject → actions, stored as `"Customer.create"` |
| `auth.user_group_permission` | The groups' permissions, by app (`app`, from `SessionModule.forRoot({ app })`) |
| `@dafne/permissions` | `abilityFor`: the [CASL](https://casl.js.org) ability both sides build from `{ admin, permissions }` |
| `@dafne/backend-permissions` (area `auth`) | `@Can`, `PermissionsModule`, `PermissionsService`, the groups' permissions API |
| `@dafne/frontend-permissions` | `<PermissionsProvider>`, `<Can>`, `useCan` |

## Groups and their permissions

Each app's API serves its own part of the groups' permissions, to its
admins (`@Roles(['admin'])`):

| Route | What |
| ----- | ---- |
| `GET /permissions` | What a group can be given in this app: every action of the subjects its routes check with `@Can` (`PermissionCatalog`) |
| `GET /user-groups/:id/permissions` | The group's permissions in this app |
| `PUT /user-groups/:id/permissions` | Replaces them (400 for one outside `GET /permissions`) |
| `GET /me/permissions` | The signed-in user's, in this app (any user) |

The admins manage them on the group's page, in `apps/auth/web`
(`/admin/user-groups`, Administration → User groups; the apps' sidebars
link there), which calls apps/auth/api (the group, its members) and every
app's API in its `APP_API_URLS` (`sales=http://localhost:3001,…`): one
permissions grid per app, with only that app's subjects (its `GET
/permissions`: no sales customers in hr, no hr departments in sales), each
saved to that app's API.

The all-users group ("Tutti gli utenti", `all_users`) applies to every
user of the app: the migration that introduced permissions gave it every
one, so nothing changed on day one, and a migration adding a permission
gives it to that group too (`… FROM "auth"."user_group" WHERE "all_users"`).

## Checking them

- **Backend**: `@Can('create', 'Customer')` on a route (the controller's
  module imports `PermissionsModule`) answers 403 without the permission.
  `PermissionsService` caches each user's permissions for a minute; any
  write to a group (members in apps/auth/api, permissions in the app) bumps
  `PermissionsVersion` in the cache the apps share (Redis, `REDIS_URL`),
  which drops them ([Changes apply at once](auth-user-groups.md#changes-apply-at-once)).
- **Frontend**: the `(app)` layout passes `GET /me/permissions` to
  `<PermissionsProvider>`; `<Can I="create" a="Customer">` (or `useCan`)
  hides what the user can't do.
- **Code that writes without going through a controller** checks them
  itself: the AI assistant leaves out the tools the user isn't allowed and
  checks again on confirmation; an order's status changed through `PUT`
  needs `changeStatus`.

## A resource's permissions

The CLI does it for a new resource: `dafne g backend-resource` adds its
subject with `create`, `update`, `delete` to `PERMISSIONS`, their labels,
`@Can` on the routes and the migration giving them to "Tutti gli utenti";
`dafne g backend-fsm` adds `changeStatus`; `dafne g frontend-resource`
puts the buttons in `<Can>` (`--no-permissions` on `backend-resource`
leaves the writes open to every user of the app).

To protect another action by hand: add it to `PERMISSIONS`, its labels to
`userGroups.permissions` (frontend), a migration giving it to the
`all_users` group, `@Can` on the route, `<Can>` on the button.
