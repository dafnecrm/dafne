# Change log

The change log records who changed what in a record, and when: every
create, update and delete of a resource that turns it on, and every status
change of its state machine. Users see it in the History sheet of a
record's page.

| Piece | What |
| ----- | ---- |
| `@dafne/backend-changelog` (platform) | `ChangelogModule` (`forFeature`), `ChangelogService` (`record`, `recordSnapshot`, `list`), `changelogTransitionHook`, `diff`, `snapshot` |
| `@dafne/backend-database-changelog` | The `changelog` schema: the `change` table, partitioned by resource; its migrations, written by hand |
| `@dafne/contracts` (`changelog.ts`) | `ChangeEntry`, `ChangesList`, `listChangesQuerySchema`, `CHANGE_OPERATIONS` |
| `@dafne/frontend-changelog` | The History sheet (`changelog-drawer.tsx`), how values and lists show (`formatChangeValue`, `diffListElements`), its texts under `changelog` |

Only `@dafne/backend-changelog` writes the schema. It depends only on
`auth` (the actor is a user), so any app can log to it, `apps/auth/api`
included.

## Turning it on

In the resource's module:

```ts
ChangelogModule,
ChangelogModule.forFeature<WidgetDetail>('widgets', {
  // The fields of the Detail whose changes are logged.
  fields: ['name', 'notes', 'customerId', 'items'],
  // Optional: how a field is logged, when not as it is.
  map: { items: (items) => items.map(({ position, productId, quantity }) => ({ position, productId, quantity })) },
}),
// With a state machine: its status changes too.
FsmModule.forFeature({ …, imports: [ChangelogModule], post: [changelogTransitionHook('widgets')] }),
```

and the route that reads it, in the controller:

```ts
@Get(':id/changes')
async changes(@Param('id', IdPipe) id: number, @Query(new ZodValidationPipe(listChangesQuerySchema)) query: ListChangesQuery) {
  await this.widgetsService.get(id); // 404 for a missing record, or one out of the user's scope
  return this.changelog.list('widgets', id, query);
}
```

`dafne g backend-changelog <resource>` (or `dafne g backend-resource
<name> --changelog`) writes all of this: the logged fields, `forFeature`,
the transition hook when the resource has a state machine, the route, and
the History sheet on its pages. `--partition` gives it a partition of its
own (below).

**Which fields**: those whose history matters, from the resource's
`Detail`. Leave out:

- `status`, when a state machine logs it: a status change is logged once,
  as a transition;
- computed or denormalised fields (a product's name inside an item): log
  ids, and `map` them away;
- `createdAt`, `updatedAt`, `updatedBy`…: the entry already says when and
  who.

Lists are logged as they are (`map` can sort them, or keep only their own
fields, e.g. items by position), so the sheet can tell which elements were
added, removed or changed.

## What gets logged

`forFeature` registers a **post** [write hook](crud.md#write-hooks) on
create, update and delete: the change is saved in the write's transaction,
or not at all. It compares `previous` and `result` on the listed `fields`
(their `snapshot`, after `map`):

| Operation | `changes` |
| --------- | --------- |
| `create` | Every field with a value, `from` null |
| `update` | The fields that changed, `{ from, to }`; nothing is logged when none did |
| `delete` | None |
| `transition` | `{ status: { from, to } }` (`changelogTransitionHook`, a hook of every transition) |

Values are stored as JSON: dates as ISO strings, `undefined` as null. A
create that moves straight out of `draft` logs its transition before the
create, since the transition runs inside the write.

## Reading it

`ChangelogService.list(resource, id, query)` answers a `ChangesList`
(`Page<ChangeEntry>`), newest first, 20 by default:

```json
{
  "items": [
    {
      "id": 42,
      "operation": "update",
      "changedAt": "2026-12-10T09:30:00.000Z",
      "actor": { "id": "…", "name": "Mario Rossi" },
      "changes": { "notes": { "from": "a", "to": "b" } }
    }
  ],
  "total": 1, "limit": 20, "offset": 0
}
```

`actor` is null when no user made the change (a scheduled task) or the
user was deleted. The route checks the record first with the resource's
`get`, so the log follows the record's 404 and its
[data scope](auth-data-scope.md).

## Writes that skip CrudHooks

A resource whose writes don't run through `CrudHooks` logs them itself:

- `ChangelogService.record(tx, { resource, recordId, operation, changes, actorId })`
  writes one entry, in the given transaction;
- `ChangelogService.recordSnapshot(tx, { resource, recordId, operation, snapshot, actorId })`
  works from the record's fields after the write, when the ones before
  aren't known: an update logs the fields that differ from the log's
  latest values. The log must then hold the record's create, or a
  baseline written by a migration.

**Users** are written by Better Auth, so `@dafne/backend-auth` logs them
from its `databaseHooks.user` (`userChangelog`, fields in
`USER_CHANGELOG_FIELDS`: profile, email, role, ban, verification) with
`recordSnapshot`; a migration (`*_changelog-users`) gave the existing
users a baseline. They run after Better Auth's transaction, so a failure
to log is logged, not thrown. `GET /users/:id/changes` (admins) reads it
([Users and roles](auth-users.md#change-log)).

## The table

`changelog.change`:

| Column | What |
| ------ | ---- |
| `id` | `bigserial`; with `resource`, the primary key |
| `resource` | The resource, as registered (`sales-orders`) |
| `record_id` | The record's id, as text (ids may be numbers or strings) |
| `operation` | `create`, `update`, `delete`, `transition` |
| `changes` | jsonb: `{ "notes": { "from": "a", "to": "b" } }` |
| `actor_id` | → `auth.user`, set null when the user is deleted |
| `changed_at` | When |

Indexed by `(resource, record_id, id desc)`: a record's history, newest
first.

**Partitioned by resource** (`PARTITION BY LIST (resource)`), so it can
grow without one huge index:

- `change_default` (DEFAULT) takes every resource without a partition of
  its own, so **a new resource needs no migration**;
- a busy resource gets its own (`change_sales_orders` takes `sales-orders`).

drizzle-kit can't create partitioned tables, so `src/change.ts` defines
the table for queries only, and the package's migrations are written by
hand: `pnpm dafne db generate @dafne/backend-database-changelog --custom
--name <name>`. Keep the two in line.

### A partition of its own

`dafne g backend-changelog <resource> --partition` writes the migration,
the right one of the two below (the CLI asks when the flag is left out;
run again with `--partition` on a logged resource, it only adds the
partition). By hand: if the resource has no rows yet (e.g. in the
migration that comes with its first `forFeature`), it's one statement:

```sql
CREATE TABLE "changelog"."change_invoices" PARTITION OF "changelog"."change" FOR VALUES IN ('invoices');
```

If `change_default` already holds its rows, Postgres refuses that. Move
them in the same migration (it runs in a transaction, and locks the table
while it runs):

```sql
ALTER TABLE "changelog"."change" DETACH PARTITION "changelog"."change_default";
--> statement-breakpoint
CREATE TABLE "changelog"."change_invoices" PARTITION OF "changelog"."change" FOR VALUES IN ('invoices');
--> statement-breakpoint
INSERT INTO "changelog"."change" SELECT * FROM "changelog"."change_default" WHERE "resource" = 'invoices';
--> statement-breakpoint
DELETE FROM "changelog"."change_default" WHERE "resource" = 'invoices';
--> statement-breakpoint
ALTER TABLE "changelog"."change" ATTACH PARTITION "changelog"."change_default" DEFAULT;
```

## In the frontend

The resource's pages (from `dafne g frontend-resource`, or added by `g
backend-changelog` and `sync frontend-resource`) get:

- `list<Singular>Changes` in `data` (`GET /<plural>/:id/changes`) and the
  server action `get<Singular>Changes`;
- a `<singular>-changelog.tsx` sheet (`@dafne/frontend-changelog`), with a
  label for each logged field (plus `status` when a state machine logs
  its transitions), opened by a History item of the detail page's menu.

`sync frontend-resource` names newly logged fields in the sheet.

## Grants

The apps' roles get `SELECT, INSERT` on the schema, never `UPDATE` nor
`DELETE`: the log is written and read, never changed
([Roles and grants](databases.md#roles-and-grants)).
