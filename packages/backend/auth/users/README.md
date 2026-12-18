# @dafne/backend-users

Nest lib of the users: `UsersModule`, its controller and `UsersService`.
Users are Better Auth's (`auth.user`); creating one goes through
`AuthService` (`@dafne/backend-auth`). It runs in **`apps/auth/api`**, so
every app shares the same users; the frontends call it with `authFetch`
(`@dafne/frontend-api/server`).

## API

| Method | Path                 | Who       | What                                                       |
| ------ | -------------------- | --------- | ---------------------------------------------------------- |
| `GET`  | `/users/me`          | signed in | The current user (`{ user }`)                              |
| `GET`  | `/users/options`     | signed in | What a user picker offers (`?search=`, `?roles=`)          |
| `GET`  | `/users/options/:id` | signed in | One user as a picker shows them                            |
| `GET`  | `/users`             | admin     | List, with paging, filters and sort                        |
| `GET`  | `/users/:id`         | admin     | One user                                                   |
| `GET`  | `/users/:id/changes` | admin     | The user's change log                                      |
| `POST` | `/users`             | admin     | Create a user (Better Auth admin plugin)                   |
| `PUT`  | `/users/:id`         | admin     | Replace names and role (not email or password)             |
| `POST` | `/users/:id/ban`     | admin     | Ban (`{ reason }`, not yourself): no sign-in, sessions end |
| `POST` | `/users/:id/unban`   | admin     | Lift the ban                                               |
| `DELETE` | `/users/:id`       | admin     | Delete for good (not yourself), 204                        |

The controller and the service implement `list`, `get` and `create` of
the CRUD interface (`@dafne/backend-crud`); the list is a `Page<ListedUser>`.
`update`, `delete`, `ban` and `unban` keep their own signatures: it takes the admin's request headers,
since Better Auth (`adminUpdateUser`) writes the user as that admin (its
checks, `superAdminGuard`, and the change log's actor). Only a
super-admin grants super-admin or changes, bans or deletes a super-admin.
Deleting is Better Auth's `removeUser`, a hard delete: the foreign keys
to `auth.user` cascade (sessions, accounts, app access, group members, AI
conversations) or set null (authors, assignees, change log actors).
They run no write hooks: users are written by Better Auth.

Schemas and types: `@dafne/contracts` (`users.ts`).

## Usage

```ts
import { UsersModule, UsersService } from '@dafne/backend-users';
```

## Tasks

From the monorepo root:

```sh
pnpm nx test @dafne/backend-users
pnpm nx lint @dafne/backend-users
pnpm nx typecheck @dafne/backend-users
```
