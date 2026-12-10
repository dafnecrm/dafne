# Data scope

[Permissions](auth-permissions.md) say what a user may do; the data scope
says **which records**. Users with a role of `OWN_DATA_ROLES`
(`@dafne/contracts`) and no admin role (`seesOnlyOwnData`) see only their
own records; everyone else sees them all. Reference data is never scoped.

| Piece | What |
| ----- | ---- |
| `OWN_DATA_ROLES`, `seesOnlyOwnData` (`@dafne/contracts`, `roles.ts`) | Which [roles](auth-users.md#roles) are scoped |
| `CurrentUserInterceptor`, `ownDataUserId()` (`@dafne/backend-session`) | Who the request's user is, and whether they're scoped ([Sessions in the apps' APIs](auth-sessions.md#the-current-user)) |
| `scope.ts` (`@dafne/backend-database-core`, re-exported by the apps' schema packages) | The conditions the services add to their queries |

## How a service applies it

- `CurrentUserInterceptor` (an `APP_INTERCEPTOR` of the API) makes the
  request's user `currentUser()`, like the locale; `ownDataUserId()` is
  their id when they're scoped, null otherwise (scheduled tasks have no
  user: they see everything).
- Each scoped service adds the conditions of `scope.ts` to `list` (and
  its count), `get` (`RAW`), `update` and `delete`, and checks `get`
  before a status change, so a record out of scope is a 404 everywhere:
  pages, pickers, change log, PDFs, the AI assistant's tools (all go
  through `list`/`get`).
- A record of an app's own resource is scoped through the records it
  belongs to (e.g. a document through its customer); a new resource of
  such an app applies the same conditions in its service.

Which records each app scopes, and for whom:
[Sales data scope](sales-data-scope.md).
