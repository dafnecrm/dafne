# Sessions in the apps' APIs

The apps' APIs never run Better Auth: `@dafne/backend-session` (area
`auth`) checks each request's session with the [auth app](auth.md).

```ts
// the app's root module
SessionModule.forRoot({ app: 'sales' }),
```

This registers a global `SessionGuard`. For each request it:

1. reads the cookie and asks `AUTH_URL/api/auth/get-session` (default
   `http://localhost:3000`; cached for 5 seconds per cookie);
2. answers **401** without a session, **403** if the user can't use this
   app (no `app_access` row for it, and not a global admin);
3. puts the session on the request: the user, with `apps` and `groups`
   ([what the session carries](auth-sign-in.md#what-the-session-carries)).

If `apps/auth/api` is unreachable the answer is **503**, not "signed out".

The `app` names the app everywhere: its row in `app_access`, the user's
role in it, its groups' permissions (`auth.user_group_permission.app`).

## Decorators

With the same shape as `@thallesp/nestjs-better-auth`'s:

| Decorator | What |
| --------- | ---- |
| `@Session()` | The session (`session.user` is the `SessionUser` services take as `actor`) |
| `@AllowAnonymous()` | A public route |
| `@OptionalAuth()` | A session if there is one |
| `@Roles(['admin'])` | The user's role in this app (global admins pass) |
| `@SuperAdmin()` | Global super-admins only |

What a user may write is checked by [permissions](auth-permissions.md)
(`@Can`), not by roles.

## The current user

`CurrentUserInterceptor` (an `APP_INTERCEPTOR` of the API) makes the
request's user available to the code it calls, without passing it:

- `currentUser()`: the signed-in user (id and role), or null outside a
  request (a scheduled task, an anonymous route); `withUser(user, fn)`
  sets it around a call;
- `ownDataUserId()`: their id when they see only their own records
  (`OWN_DATA_ROLES`, not an admin), else null: the services' [data
  scope](auth-data-scope.md).

## The frontend

The frontend calls the APIs from its server with `backendFetch` (the app's
API) and `authFetch` (`apps/auth/api`), which forward the browser's cookies
([Contracts](contracts.md#calling-the-api)).
