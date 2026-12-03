[← Index](README.md)

# Architecture

Dafne is a family of apps that share sign-in and users. Each app has a
frontend (Next.js), an API (NestJS) and its own schema in the Postgres
database. One service,
`apps/auth`, handles sign-in for all of them.

```
browser ──► sales-web ──/api/auth/*──► apps/auth ──► auth schema
                    └─ data ───────► sales-api ──► sales, core schemas (FK → auth.user)
                                       └─ session? ─► apps/auth
```

## Shared sign-in: `apps/auth`

- Runs [Better Auth](https://www.better-auth.com) under `/api/auth/*`, the
  users API (`/users`), the app access (`app_access`) and the
  [user groups](#user-groups) (`/user-groups`), on the `auth` schema.
  It's built from `@dafne/backend-auth`, `@dafne/backend-users`,
  `@dafne/backend-user-groups` and `@dafne/backend-database-auth`.
- **Only this app runs Better Auth** and writes the `auth` schema. The
  apps' APIs never add `AuthModule`; they only read the `auth` tables
  (`auth.user`, `auth.user_group`…: joins, foreign keys), except their own
  rows of the groups' permissions (`auth.user_group_permission`, by app).
- The frontends **proxy `/api/auth/*`** to it (`next.config.ts`), so the
  session cookie (`dafne.session_token`) belongs to the frontend's origin.
  With `COOKIE_DOMAIN` (e.g. `cliente.it`) it belongs to the parent domain,
  and every app under it (`sales.cliente.it`, `reporting.cliente.it`) shares
  the sign-in.
- On startup it creates the admin from `ADMIN_EMAIL` / `ADMIN_PASSWORD`.
- Verification emails are sent with Resend, in the user's language.

## App access

`app_access` says which user can use which app, and with which role:
the session carries it as `user.apps` (e.g. `{ sales: "admin" }`), and
the ids of the user's groups as `user.groups` (e.g. `[1, 4]`; the
all-users groups apply to whoever can use the app, so they aren't listed).
Their names, for any signed-in user, come from apps/auth's
`GET /me/user-groups`.

- A new user gets the apps in `DEFAULT_APPS` (e.g. `sales`).
- Global admins (`role: admin`) can use every app.
- Super-admins (`role: super-admin`) have every admin permission, plus the
  settings above them (the [AI assistant](assistant.md)'s providers,
  models and agents, `@SuperAdmin()`). Only a super-admin grants the role
  or changes a super-admin (`superAdminGuard`, `@dafne/auth-options`).
  The first one comes from `SUPER_ADMIN_EMAILS` (apps/auth), applied on
  startup to users who exist.
- Back-office staff (`role: backoffice`) and sales reps (`role: salesrep`)
  are plain users (Better Auth's `userAc`) whose role says what they do:
  user pickers (`UserSelect` of `@dafne/frontend-users`) ask
  `GET /users/options?roles=backoffice,salesrep` for the users with one of
  those roles, and show each one's role. `GET /users/options` and
  `/users/options/:id` answer any signed-in user, with ids, names and
  roles only, never banned users in the search. What they may do still
  comes from their [user groups](#permissions).

## User groups

`@dafne/backend-user-groups`, served by `apps/auth` (`/user-groups`,
global admins and super-admins, like `/users`), keeps named groups of
users (`auth.user_group`, `auth.user_group_member`): generic, not tied to
a feature, and **shared by every app**. What a group can do is each app's
own: its [permissions](#permissions) are kept by app
(`auth.user_group_permission`, its `app` column), and in
sales a group also decides who can use an
[AI agent](assistant.md#who-can-use-an-agent).

- `GET /user-groups?memberId=<user id>` lists the groups a user is in.
- An all-users group (`all_users`, "Tutti gli utenti") has no members: it
  applies to every user who has access to the app reading it
  (`app_access`).
- The frontend's group pages call both: apps/auth for the group and its
  members, the app's API for its permissions
  (`GET`/`PUT /user-groups/:id/permissions`).

## Permissions

What a user may **write** (create, edit, delete, plus actions such as an
order's status) comes from their groups' permissions; reading stays open
to every user of the app. Admins (global, or `admin` in the app) can do
everything.

- The catalog is `PERMISSIONS` in `packages/contracts/src/permissions.ts`
  (subject → actions, stored as `"Customer.create"`).
- Groups hold them per app (`auth.user_group_permission`, with the app's
  name in `app`, from `SessionModule.forRoot({ app })`;
  `@dafne/backend-permissions`: `PUT /user-groups/:id/permissions`, admins
  of the app), managed in Admin → Accesso → Gruppi di utenti. The "Tutti
  gli utenti" group (`all_users`) applies to every user of the app: the
  migration gave it every permission, so nothing changed on day one. A
  migration adding a permission gives it to that group too
  (`… FROM "auth"."user_group" WHERE "all_users"`).
- Both sides build the same [CASL](https://casl.js.org) ability from
  `{ admin, permissions }` (`abilityFor`, `@dafne/permissions`):
  - **backend**: `@Can('create', 'Customer')` on a route
    (`@dafne/backend-permissions`; the controller's module imports
    `PermissionsModule`) answers 403 without the permission.
    `PermissionsService` caches each user's permissions for a minute; any
    write to a group (members in apps/auth, permissions in the app) bumps
    `PermissionsVersion` in the cache the apps share (Redis, `REDIS_URL`
    in both), which drops them;
  - **frontend**: the `(app)` layout passes `GET /me/permissions` to
    `<PermissionsProvider>`; `<Can I="create" a="Customer">` (or `useCan`)
    from `@dafne/frontend-permissions` hides what the user can't do.
- Code that writes without going through a controller checks it itself: the
  AI assistant leaves out the tools the user isn't allowed and checks again
  on confirmation; an order's status changed through `PUT` needs
  `changeStatus`.

The CLI does it for a new resource: `dafne g backend-resource` adds its
subject with `create`, `update`, `delete` to `PERMISSIONS`, their labels,
`@Can` on the routes and the migration giving them to "Tutti gli utenti";
`dafne g backend-fsm` adds `changeStatus`; `dafne g frontend-resource`
puts the buttons in `<Can>` (`--no-permissions` on `backend-resource`
leaves the writes open to every user of the app). To protect another
action by hand: add it to `PERMISSIONS`, its labels to
`userGroups.permissions` (frontend), a migration giving it to the
`all_users` group, `@Can` on the route, `<Can>` on the button.

## Data scope

Permissions say what a user may do; the data scope says **which records**.
Users with a role of `OWN_DATA_ROLES` (`@dafne/contracts`, today
`salesrep`) and no admin role (`seesOnlyOwnData`) see only their own sales
records; everyone else sees them all. Reference data (products, units,
countries, payment terms, order types, templates) is never scoped.

| Records | Visible to a sales rep when |
| --- | --- |
| customers | they created it, or are its sales rep (`customer.sales_rep_id`) |
| quotations, sales orders, invoices | they created it, or its customer is visible |
| activities | they created it, or it's assigned to them |

- `CurrentUserInterceptor` (`@dafne/backend-session`, an `APP_INTERCEPTOR` of
  the API) makes the request's user `currentUser()`, like the locale;
  `ownDataUserId()` is their id when they're scoped, null otherwise
  (scheduled tasks have no user: they see everything).
- The conditions are in `@dafne/backend-database-core` (`scope.ts`, re-exported by the sales package:
  `visibleCustomer`, `visibleViaCustomer`, `visibleActivity`). Each service
  adds them to `list` (and its count), `get` (`RAW`), `update` and `delete`,
  and checks `get` before a status change, so a record out of scope is a
  404 everywhere: pages, pickers, change log, PDFs, the AI assistant's
  tools (all go through `list`/`get`) and the dashboard's figures.
- A quotation, order or invoice can only be saved for a visible customer
  (`seesCustomer`, 400). A sales rep's new customer gets them as its sales
  rep; a customer's sales rep must have the `salesrep` role.
- **A new sales resource** applies the same conditions in its service.

## Sessions in the apps' APIs: `@dafne/backend-session`

An app's API checks sessions without Better Auth:

```ts
// the app's root module
SessionModule.forRoot({ app: 'sales' }),
```

This registers a global `SessionGuard`. For each request it:

1. reads the cookie and asks `AUTH_URL/api/auth/get-session` (cached for 5
   seconds per cookie);
2. answers **401** without a session, **403** if the user can't use this app;
3. puts the session on the request.

If `apps/auth` is unreachable the answer is **503**, not "signed out".

Decorators, with the same shape as `@thallesp/nestjs-better-auth`'s:
`@Session()`, `@AllowAnonymous()`, `@OptionalAuth()`, `@Roles(['admin'])`
(the user's role in this app), `@SuperAdmin()` (global super-admins only).

## Frontend ↔ backend: contracts

The frontend calls the APIs **from its server**, with `backendFetch` (the
app's API) and `authFetch` (`apps/auth`) from `@dafne/frontend-api/server`.
They forward the browser's cookies, the user's language
(`Accept-Language`) and `Origin: APP_URL` (Better Auth's CSRF check).

Both sides share **`@dafne/contracts`**, so they can't drift:

- request schemas (Zod) and response types, one file per resource;
- schemas hold **message keys** (`customers.name.required`), not texts.
  The texts are in `contracts/src/messages` (`en`, `it`);
- the backend validates with `ZodValidationPipe` and translates errors with
  `I18nExceptionFilter` (`@dafne/backend-common`, default locale `en`);
  the frontend translates the same keys.

## CRUD resources: one interface

Every CRUD resource (customers, products, activities, sales orders, sales
order types) has the same controller and service methods, typed by
`@dafne/backend-crud`. The compiler checks them (`implements`), and
`dafne g backend-resource` writes them:

| Route            | Controller / service | Service signature                            |
| ---------------- | -------------------- | -------------------------------------------- |
| `GET /`          | `list`               | `list(query?): Promise<List>`                |
| `GET /:id`       | `get`                | `get(id): Promise<Detail>` (404 if missing)  |
| `POST /`         | `create`             | `create(body, actor): Promise<Detail>`       |
| `PUT /:id`       | `update`             | `update(id, body, actor): Promise<Detail>`   |
| `DELETE /:id`    | `delete` (204)       | `delete(id, actor): Promise<void>` (logical) |

- Every list answers a `Page<T>` (`@dafne/contracts`): `{ items, total, limit,
  offset }`, e.g. `ProductsList = Page<ListedProduct>`.
- `actor` is the signed-in `SessionUser` (`session.user`), not only its id.
- Extra routes sit next to them with their own names (`PATCH
  /activities/:id/close`, `POST /sales-orders/:id/status`).
- A resource that lacks some of the five implements a `Pick` of the
  interface: `users` (in `apps/auth`) has `list`, `get` and `create`, and
  no write hooks, since Better Auth writes them.
- Who may call a route is decided by Nest guards (`@Roles()`), not by the
  interface.

### Write hooks

`create`, `update` and `delete` run through the resource's `CrudHooks`
(`registry.for('<resource>', { db, load })` in the service). That runner
opens one transaction and runs, in order:

1. `previous` (update, delete): the record before the write, read only
   when the operation has hooks;
2. **pre** hooks: they may change `context.body`, or stop the write by
   returning a message key (403) or throwing;
3. the write itself;
4. `result` (create, update): the record after the write, read in the
   transaction;
5. **post** hooks: they may write related rows with `context.tx`, and a
   failure rolls everything back.

After the commit come the **afterCommit** hooks, for emails, notifications
and calls to other systems. They have no transaction, the response doesn't
wait for them, and their errors are only logged.

Hooks are injectable classes, registered from any module:

```ts
@Module({
  imports: [
    CrudHooksModule.forFeature('customers', {
      delete: { pre: [NoOpenOrdersHook] },
      create: { afterCommit: [WelcomeEmailHook] },
    }, { imports: [NotificationsModule] }),
  ],
})
export class SalesOrdersModule {}
```

Registrations from several modules add up, in import order. A lib can then
hook into a resource it depends on (sales orders into customers) without
that resource knowing about it. Hooks are a business rule on the data: who
may call the endpoint stays with Nest guards.

### Change log

`@dafne/backend-changelog` records a resource's changes in the
`changelog` schema ([Databases](databases.md#the-change-log)). A
resource's module turns it on, and the lib needs no edits:

```ts
ChangelogModule,
ChangelogModule.forFeature<SalesOrderDetail>('sales-orders', {
  fields: ['notes', 'customerId', 'typeId', 'items'],
  // optional: how a field is logged (e.g. items without product names)
  map: { items: (items) => items.map(({ position, productId, quantity }) => ({ position, productId, quantity })) },
}),
FsmModule.forFeature({ …, imports: [ChangelogModule], post: [changelogTransitionHook('sales-orders')] }),
```

- `forFeature` adds a **post** write hook (create, update, delete), so
  the change is saved in the write's transaction or not at all. It
  compares `previous` and `result` on the listed `fields`: a create logs
  their first values, an update only what changed (nothing if nothing
  did), a delete no fields.
- `changelogTransitionHook(resource)` is a hook of **every** transition
  of the state machine (`FsmModule.forFeature({ pre, post })`): it logs
  `{ status: { from, to } }` as a `transition`. Keep `status` out of
  `fields`, so a status change is logged once. In a create that moves
  straight out of `draft`, the transition is logged before the create
  (it runs inside the write).
- `ChangelogService.list(resource, id, query)` reads a record's changes,
  newest first (`Page<ChangeEntry>` of `@dafne/contracts`), e.g.
  `GET /sales-orders/:id/changes`.

**Users** are written by Better Auth, not through CrudHooks, so
`@dafne/backend-auth` logs them from its `databaseHooks.user` (`after`
create, update, delete: `userChangelog`, fields in
`USER_CHANGELOG_FIELDS`) with `ChangelogService.recordSnapshot`. Those
hooks get only the new row, so an update's `from` values are the log's
latest ones; a migration (`*_changelog-users`) gave the users already
there a baseline create. They run after Better Auth's transaction: a
failure to log is logged, not thrown. The actor is the request's
signed-in user (none for a sign-up). `GET /users/:id/changes` (admins)
reads it; `dafne g backend-changelog` doesn't apply to users.

## Better Auth options shared by both sides

`@dafne/auth-options` holds the options that don't depend on the database
or the environment (user fields such as `firstname`, `lastname`; the admin
plugin). The backend (`createAuth`) adds database, secret and URLs; the
frontend imports only the **type**, to infer the user's fields in the
client.

## Adding an app

A new app follows the same shape: its API with
`SessionModule.forRoot({ app: '<name>' })`, its own schema (`<name>`, in
its area `packages/backend/<name>`, with `@dafne/backend-database-<name>`
merging `coreRelationParts`), its frontend proxying `/api/auth`. It reuses
the `core` libs (customers, products…) and never the other scenarios'
([Project boundaries](boundaries.md#backend-areas)). `dafne g backend-app`
generates the API (see [CLI](cli.md#g-app)).

## See also

- [Databases and migrations](databases.md)
- [Project boundaries](boundaries.md)
- [Getting started](getting-started.md)
