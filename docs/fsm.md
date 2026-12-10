# State machines (FSM)

A resource with a workflow (a quotation: draft → sent → accepted) keeps its
records' status in a `status` column, and changes it only through its
state machine. The machine says which status may follow which, and runs,
in one transaction, the guards and hooks of each passage: the checks that
may refuse it, and what else it must do (send a PDF, create a sales
order, log the change).

| Piece | What |
| ----- | ---- |
| `@dafne/backend-fsm` (platform) | `FsmModule.forFeature`, `StateMachine`, `@InjectStateMachine`, `StateTransition`, the guard and hook types |
| `<singular>.states.ts` | The resource's `<S>_STATES` (which status moves to which, with its guards and hooks) and `<S>_STATE_MACHINE` (its name) |
| `<singular>.transition.ts` | The resource's `StateTransition`: how to read and write a record's status |
| `@dafne/contracts` | `<S>_STATUSES`, `<singular>StatusBodySchema`, the messages `fsm.transitionNotAllowed`, `fsm.transitionForbidden` |

A resource gets all of it from the CLI: `dafne g backend-fsm <resource>
--statuses draft,open,closed` ([below](#generating-a-machine)).

## The states

`StatesConfig`: for each status, the statuses it may move to, each with
its **guards**, **pre** and **post** hooks. A status with no entry is
final.

```ts
export const WIDGET_STATE_MACHINE = 'widget';

export const WIDGET_STATES: StatesConfig<WidgetStatus, number> = {
  draft: {
    open: { guards: [WidgetHasItemsGuard], post: [NotifyOwnerHook] },
    cancelled: {},
  },
  open: {
    draft: {},
    closed: { pre: [CheckStockHook], post: [CreateInvoiceHook] },
  },
  // closed and cancelled: final
};
```

`StateMachine.nextStatuses(from)` reads it (`Object.keys(states[from])`):
the services answer it in the detail (`nextStatuses`), and the pages show
only those choices.

## A transition

`stateMachine.transition(id, to, { user?, tx? })` runs, in one
transaction:

1. **`currentStatus`**: reads the record's status, locking the row
   (`FOR UPDATE`), so two transitions of the same record can't run at
   once. A missing record throws (404).
2. Nothing happens if the record is already in `to` (a form saved with
   the same status).
3. **Not allowed**: `to` isn't in `states[from]`: 400
   `fsm.transitionNotAllowed`.
4. **Guards**, in order: `true` goes on; `false` stops with 403
   `fsm.transitionForbidden`; a message key stops with 403 and that key.
   Nothing has been written yet.
5. **Pre hooks**: the passage's, then those of every transition.
6. **`execute`**: writes the new status (and its timestamps, who changed
   it).
7. **Post hooks**: the passage's, then those of every transition.

A hook that returns a message key (403) or throws rolls everything back,
the status included.

| Context field | What |
| ------------- | ---- |
| `id` | The record |
| `from`, `to` | Its status now, and the one it moves to |
| `tx` | The transition's transaction: write in it, so a failure undoes it all |
| `user` | Who asked, when a user did (none for a scheduled task) |

**In the caller's transaction**: with `{ tx }` the transition runs in it,
e.g. a service's `create` that moves a new record out of its initial
status, or a hook that changes another record. Without it the machine
opens one.

## The transition class

The resource-specific part: reading and writing the status.

```ts
@Injectable()
export class WidgetTransition extends StateTransition<WidgetStatus, number> {
  async currentStatus(id: number, tx: Transaction): Promise<WidgetStatus> {
    // FOR UPDATE: a second change of the same widget waits for this one.
    const [found] = await tx
      .select({ status: widget.status })
      .from(widget)
      .where(and(eq(widget.id, id), isNull(widget.deletedAt)))
      .for('update');
    if (!found) {
      throw new NotFoundException(msg('widgets.notFound'));
    }
    return found.status;
  }

  async execute({ id, to, tx, user }: TransitionContext<WidgetStatus, number>): Promise<void> {
    await tx
      .update(widget)
      .set({
        status: to,
        // A timestamp per status, when the resource keeps one.
        closedAt: to === 'closed' ? new Date() : undefined,
        updatedAt: new Date(),
        ...(user && { updatedById: user.id }),
      })
      .where(eq(widget.id, id));
  }
}
```

## Guards and hooks

Both are injectable classes, built by Nest with their dependencies.

**A guard** checks, before anything is written:

```ts
@Injectable()
export class WidgetHasItemsGuard implements TransitionGuard<WidgetStatus, number> {
  async canTransition({ id, tx }: TransitionContext<WidgetStatus, number>): Promise<TransitionGuardResult> {
    const count = await tx.$count(widgetItem, eq(widgetItem.widgetId, id));
    // true: go on; a message key: 403 with it; false: 403 fsm.transitionForbidden.
    return count > 0 || msg('widgets.items.enterAtLeastOneItem');
  }
}
```

**A hook** does what the passage needs, in the transition's transaction:

```ts
@Injectable()
export class CreateInvoiceHook implements TransitionHook<WidgetStatus, number> {
  constructor(private readonly invoices: InvoicesService) {}

  async run({ id, tx, user }: TransitionContext<WidgetStatus, number>): Promise<TransitionHookResult> {
    if (!user) {
      // A throw fails the transition (500 here; throw an HttpException for another status).
      throw new Error(`Widget ${id}: closing it needs a user, the invoice's creator.`);
    }
    const widget = await this.loadWidget(id, tx);
    if (!widget.customerId) {
      return msg('widgets.customerId.required'); // 403, nothing saved
    }
    // Writes in `tx`: rolled back with the transition if anything after it fails.
    await this.invoices.create({ customerId: widget.customerId, items: widget.items, … }, user, { tx });
  }
}
```

- **Pre hooks** run before the status changes: checks that need more than
  a guard, or writes that must come first.
- **Post hooks** run after it: what follows from the new status (create a
  record, enqueue an email with `enqueue(email, { tx })`, so it's sent only
  if the transition commits).
- **Hooks of every transition** go to `forFeature`'s `pre` and `post`,
  and run after each passage's own: the change log's
  `changelogTransitionHook` ([Change log](changelog.md)).

## Wiring it

In the resource's module:

```ts
@Module({
  imports: [
    FsmModule.forFeature<WidgetStatus, number>({
      name: WIDGET_STATE_MACHINE,
      transition: WidgetTransition,
      states: WIDGET_STATES,
      // Hooks of every transition, after each passage's own.
      post: [changelogTransitionHook('widgets')],
      // The modules the transition, guards and hooks need.
      imports: [ChangelogModule, InvoicesModule],
    }),
  ],
  providers: [WidgetsService],
})
export class WidgetsModule {}
```

The guards and hooks aren't registered anywhere else: `forFeature`
collects every class in `states` and in `pre`/`post`, provides them with
the transition, and hands their instances to the machine. That's why
`states` holds classes, not instances.

In the service:

```ts
constructor(
  @InjectStateMachine(WIDGET_STATE_MACHINE)
  private readonly stateMachine: StateMachine<WidgetStatus, number>,
) {}

/** POST /widgets/:id/status */
async changeWidgetStatus(id: number, status: WidgetStatus, user: SessionUser): Promise<WidgetDetail> {
  // 404 outside the user's scope: the machine reads by id only.
  await this.get(id);
  await this.stateMachine.transition(id, status, { user });
  return this.get(id);
}

/** POST /widgets/next-statuses */
nextStatuses(status: WidgetStatus): WidgetStatus[] {
  return this.stateMachine.nextStatuses(status);
}
```

- **The status is never written directly**: the column is `@api nosave`,
  so `create` and `update` leave it out of their insert and update. A
  record is born in the initial status; a body's `status` moves it through
  the machine, in the write's transaction
  (`stateMachine.transition(id, body.status, { tx, user: actor })`).
- **The routes**: `POST /:id/status` (`<singular>StatusBodySchema`, with
  `@Can('changeStatus', '<Subject>')`, [Permissions](auth-permissions.md))
  and `POST /next-statuses`.
- **A machine of its own** for code that should make only some passages:
  a second `forFeature` with another name and fewer states, reusing the
  transition class and the change log hook, e.g. the quotations' expiry
  task (`sent → expired` only, [Quotations](sales-quotations.md)).

## Generating a machine

```sh
dafne g backend-fsm invoice --statuses draft,sent,paid   # each moves to the next; paid is final
dafne g backend-fsm invoice --statuses draft,sent,paid --initial sent
dafne g backend-fsm activity                             # the table has a status enum: its values
```

It writes the `status` column (an enum, `NOT NULL`, default the initial
status, `@api nosave`) and syncs the contract, `<singular>.states.ts`
(each status moving to the next: edit it), `<singular>.transition.ts`,
`FsmModule.forFeature` (with the change log's hook when the resource has
one), the service's methods, the routes, and the packages. Left to you:
the `changeStatus` permission and `@Can`, the migration when the column is
new, and the pages (`dafne sync frontend-resource`)
([The `dafne` CLI](cli.md#g-backend-fsm)).

Real machines: [Quotations](sales-quotations.md#statuses),
[Sales orders](sales-orders.md#statuses), [Invoices](sales-invoices.md#statuses).
