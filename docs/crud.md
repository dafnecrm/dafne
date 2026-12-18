# CRUD resources

Every CRUD resource (customers, products, activities, quotations, sales
orders…) has the same controller and service methods, typed by
`@dafne/backend-crud` (area `platform`), and runs its writes through the
same hooks. The compiler checks the methods (`implements`), `dafne g
backend-resource` writes them, and the CLI's syncs rely on their names.

| Piece | What |
| ----- | ---- |
| `CrudController<Id, Query, List, Body, Detail>` | The controller's five methods, mapped to the routes |
| `CrudService<Id, Query, List, Body, Detail>` | The service's five methods |
| `Actor` | Who writes: the whole `SessionUser`, not only its id |
| `CrudHooksModule`, `CrudHooksRegistry`, `CrudHooks` | The write hooks: registered by any lib, run by the resource's service |
| `Page<T>` (`@dafne/contracts`) | The response of every list |

## One interface

| Route | Controller / service | Service signature |
| ----- | -------------------- | ----------------- |
| `GET /` | `list` | `list(query?): Promise<List>` |
| `GET /:id` | `get` | `get(id): Promise<Detail>` (404 if missing or deleted) |
| `POST /` | `create` | `create(body, actor): Promise<Detail>` |
| `PUT /:id` | `update` | `update(id, body, actor): Promise<Detail>` |
| `DELETE /:id` | `delete` (204) | `delete(id, actor): Promise<void>` (logical) |

- The types come from the resource's [contract](contracts.md#a-resources-contract):
  `CrudController<number, ListCustomersQuery, CustomersList, CustomerBody, CustomerDetail>`.
- `Id` is the type of `:id`: a number for serial ids, a string for text
  or uuid ids (units, payment terms, sales order types).
- Controllers pass `session.user` as the `actor`.
- **Extra routes** sit next to them with their own names (`PATCH
  /activities/:id/close`, `POST /sales-orders/:id/status`,
  `GET /:id/changes`).
- **A resource that lacks some of the five** implements a `Pick` of the
  interface: `users` (in `apps/auth/api`) has `list`, `get` and `create`, and
  no write hooks, since Better Auth writes them.
- **Who may call** a route is decided by Nest guards (`@Can`, `@Roles`;
  [Permissions](auth-permissions.md)), not by the interface.

## The controller

```ts
@Controller('customers')
export class CustomersController implements CrudController<number, ListCustomersQuery, CustomersList, CustomerBody, CustomerDetail> {
  @Get()
  list(@Query(new ZodValidationPipe(listCustomersQuerySchema)) query: ListCustomersQuery) { … }

  @Get(':id')
  get(@Param('id', IdPipe) id: number) { … }

  @Post()
  @Can('create', 'Customer')
  create(@Body(new ZodValidationPipe(customerBodySchema)) body: CustomerBody, @Session() session: UserSession) {
    return this.customersService.create(body, session.user);
  }
  // update: @Can('update', …); delete: @Can('delete', …), @HttpCode(204)
}
```

- `ZodValidationPipe` (`@dafne/backend-common`) validates the body and the
  query with the contract's schemas: 400, one message key per issue.
- `IdPipe` turns `:id` into a number; anything that isn't a valid id is a
  404, not a 400.

## The service

- **`list`** answers a `Page<T>`: `{ items, total, limit, offset }`
  (`limit` 1–100, a default page size of its own, e.g. 20). Each field of
  `<S>_FILTER_FIELDS` is a query param: the id and the keys to other
  records match exactly (`EXACT_FILTERS`, `?customerId=3`), the others
  match text the field contains (`ilike`, wildcards escaped); filters
  combine with AND. A `search` param, when the resource has one, matches
  the id or the name. Sorted by `sortBy` (default `id`) and `sortDirection`
  (default `desc`), then by id, so pages are stable.
- **`get`** reads one record with what the detail shows (relations, who
  created and last updated it); 404 (`<resource>.notFound`) if it's
  missing or deleted.
- **Deletes are logical**: `delete` sets `deletedAt`, and every read
  leaves deleted records out (a unique index may still count them).
- **The data scope**: a resource with owners adds `ownDataUserId()`'s
  conditions to `list`, `get`, `update` and `delete`
  ([Data scope](auth-data-scope.md)).
- **Labels** in another language are read with the helpers of
  `localized.ts` ([Translated labels](databases.md#translated-labels)).
- **Constraint errors** become client errors: the service maps the ones a
  body can cause with `rethrowPostgresError` (a taken email: 409 with its
  key; a missing foreign key: 400), and `PostgresErrorInterceptor` (an
  `APP_INTERCEPTOR` of the app) turns any other into a generic 409 or 400
  instead of a 500.

## Write hooks

`create`, `update` and `delete` run through the resource's `CrudHooks`,
which the service gets from the registry. What a service does, for a
resource `widgets`:

```ts
@Injectable()
export class WidgetsService
  implements CrudService<number, ListWidgetsQuery, WidgetsList, WidgetBody, WidgetDetail>
{
  private readonly hooks: CrudHooks<number, WidgetBody, WidgetDetail>;

  constructor(
    @InjectDrizzle() private readonly db: Database,
    registry: CrudHooksRegistry,
  ) {
    // 1. Get the resource's runner: its name, the database, and how to
    //    read a record in a transaction (for `previous` and `result`).
    this.hooks = registry.for('widgets', { db, load: (id, tx) => this.get(id, tx) });
  }

  // `get` takes an executor, so the runner can read in the write's transaction.
  async get(id: number, db: Executor = this.db): Promise<WidgetDetail> { … }

  async create(body: WidgetBody, actor: Actor): Promise<WidgetDetail> {
    // 2. Write inside the runner, with its `tx` and the `body` the pre
    //    hooks left; return the new id. The runner returns `result`.
    return this.hooks.create({ body, actor }, async ({ tx, body }) => {
      const [{ id }] = await tx
        .insert(widget)
        .values({ ...body, createdById: actor.id, updatedById: actor.id })
        .returning({ id: widget.id });
      return id;
    });
  }

  async update(id: number, body: WidgetBody, actor: Actor): Promise<WidgetDetail> {
    // 3. Same for update: write, or throw 404 when nothing matched.
    return this.hooks.update({ id, body, actor }, async ({ tx, body }) => {
      const { rowCount } = await tx
        .update(widget)
        .set({ ...body, updatedById: actor.id, updatedAt: new Date() })
        .where(and(eq(widget.id, id), isNull(widget.deletedAt)));
      if (rowCount === 0) {
        throw new NotFoundException(msg('widgets.notFound'));
      }
    });
  }

  async delete(id: number, actor: Actor): Promise<void> {
    // 4. And for delete: a logical one, setting deletedAt.
    await this.hooks.delete({ id, actor }, async ({ tx }) => {
      const now = new Date();
      const { rowCount } = await tx
        .update(widget)
        .set({ deletedAt: now, updatedAt: now, updatedById: actor.id })
        .where(and(eq(widget.id, id), isNull(widget.deletedAt)));
      if (rowCount === 0) {
        throw new NotFoundException(msg('widgets.notFound'));
      }
    });
  }
}
```

Its module imports `CrudHooksModule`, for `CrudHooksRegistry`.
`dafne g backend-resource` writes all of this.

The runner opens one transaction and runs, in order:

1. `previous` (update, delete): the record before the write, read with
   `load`, only when the operation has hooks;
2. **pre** hooks: they may change `context.body` (the write saves what
   they leave), or stop the write by returning a message key (403) or
   throwing;
3. the write itself (`create`'s returns the new id);
4. `result` (create, update): the record after the write, read with
   `load` in the transaction;
5. **post** hooks: they may write related rows with `context.tx`, and a
   failure rolls everything back.

After the commit come the **afterCommit** hooks, for emails, notifications
and calls to other systems. They get the context without the transaction,
the response doesn't wait for them, and their errors are only logged.

| Context field | What |
| ------------- | ---- |
| `resource`, `operation` | e.g. `customers`, `delete` |
| `actor` | Who writes |
| `tx` | The write's transaction (not in afterCommit) |
| `id` | Given for update and delete, set after the insert for create |
| `body` | The body of create and update |
| `previous`, `result` | The record before and after |

**In the caller's transaction**: a write with `{ tx }` (`WriteInput`)
runs in it, with its hooks, e.g. a state machine's hook that creates a
record (accepting a quotation creates its sales order). Its afterCommit
hooks then run once the write is done, before the caller commits.

## Adding hooks

Hooks are injectable classes, built by Nest with their dependencies:
`CrudHook` (pre and post) and `CrudAfterCommitHook`. A hook answers
nothing to let the write go on, a message key to stop it (403), or
throws for another error.

**A pre hook** runs before the write, in its transaction: it may change
`context.body`, or stop the write.

```ts
@Injectable()
export class CheckWidgetHook implements CrudHook<number, WidgetBody, WidgetDetail> {
  // Dependencies are injected: the hook is a provider.
  constructor(private readonly gadgets: GadgetsService) {}

  async run({ operation, id, body, tx }: CrudHookContext<number, WidgetBody, WidgetDetail>): Promise<CrudHookResult> {
    // `id` and `previous` exist for update and delete, not yet for create.
    // Read in the write's transaction (`tx`), so it sees what the write sees.
    if (operation !== 'create' && (await this.gadgets.isLocked(id!, tx))) {
      return msg('widgets.locked'); // stops the write: 403 with this message key
    }
    if (body) {
      body.name = body.name.trim(); // the write saves what pre hooks leave
    }
    // Nothing returned: the write goes on.
  }
}
```

**A post hook** runs after the write, in the same transaction: it sees
`result`, may write related rows, and can still fail the write: a message
key it returns (403) or an error it throws rolls back everything, the
write included.

```ts
@Injectable()
export class LogWidgetHook implements CrudHook<number, WidgetBody, WidgetDetail> {
  async run({ operation, id, result, actor, tx }: CrudHookContext<number, WidgetBody, WidgetDetail>): Promise<CrudHookResult> {
    // `result` (create, update) is the record as written; `previous` as it was.
    // A rule only the written record can tell: the write is undone.
    if (result && result.quantity > result.maxQuantity) {
      return msg('widgets.quantity.tooHigh'); // 403, nothing saved
    }
    await tx.insert(widgetHistory).values({ widgetId: id, operation, actorId: actor.id });
    // An error thrown here (e.g. the insert breaking a constraint) rolls it all back too.
  }
}
```

**An after-commit hook** runs once the transaction committed: no `tx`,
the response doesn't wait for it, and a throw is only logged. For what
can't be undone: emails, notifications, other systems.

```ts
@Injectable()
export class NotifyWidgetHook implements CrudAfterCommitHook<number, WidgetBody, WidgetDetail> {
  constructor(private readonly emails: EmailsClient) {}

  async run({ id, result }: CrudCommittedContext<number, WidgetBody, WidgetDetail>) {
    await this.emails.enqueue({ key: `widgets.created/${id}`, to: …, templateId: …, variables: { name: result!.name } });
  }
}
```

**Registering them**, from any module: by resource, operation and phase,
with the modules their dependencies come from.

```ts
@Module({
  imports: [
    CrudHooksModule.forFeature('widgets', {
      create: { pre: [CheckWidgetHook], post: [LogWidgetHook], afterCommit: [NotifyWidgetHook] },
      update: { pre: [CheckWidgetHook], post: [LogWidgetHook] },
      delete: { pre: [CheckWidgetHook] },
    }, { imports: [GadgetsModule, EmailsClientModule] }),
  ],
})
export class GadgetsWidgetsModule {}
```

Real ones: `ProductNotUsedHook` (`@dafne/backend-sales-orders`, a pre hook
on core's products), `changelogCrudHook` (`@dafne/backend-changelog`, a
post hook).

- Registrations from several modules add up, in import order.
- A lib can hook into a resource it depends on (sales orders into core's
  products) without that resource knowing about it: that's how an app adds
  to core ([Project boundaries](boundaries.md)).
- Hooks are a business rule on the data: who may call the endpoint stays
  with the guards.
- The resource's own module imports `CrudHooksModule`, for its service's
  `CrudHooksRegistry`.

Platform features plug in the same way: the [change
log](changelog.md) is a post hook (`ChangelogModule.forFeature`),
and a state machine's transitions have pre and post hooks of their own
(`FsmModule.forFeature`, [State machines](fsm.md)).

## Generating a resource

`dafne g backend-resource <name>` writes the contract, the table, and a
Nest lib with the module, the controller and the service implementing
these interfaces, their specs, the permissions and the migration;
`--changelog` adds its change log. `dafne sync contract <resource>` keeps
the contract, the service's queries and the specs in line with the table
([The `dafne` CLI](cli.md), [Recipes](workflows.md#add-a-backend-resource)).
