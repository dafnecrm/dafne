# Scheduled tasks

`apps/sales-tasks` runs the sales app's background jobs: on a schedule
(cron), when an admin starts one, or when another backend (`apps/sales-api`)
asks. Admins see them in the frontend under **Admin › Scheduled tasks**
(`/admin/tasks`): settings, runs, logs and errors.

## Pieces

| Piece                                          | What                                                                                  |
| ---------------------------------------------- | ------------------------------------------------------------------------------------- |
| `apps/sales-tasks` (port 3002)                 | The BullMQ worker, the schedules and the admins' API (`/tasks`, `/task-runs/:id`)       |
| `@dafne/backend-tasks`                         | `@Task`, `TaskHandler`, `TasksModule` (the tasks app's side), `TasksClientModule` / `TasksClient` (any backend) |
| `@dafne/backend-database-tasks` (schema `tasks`) | `task` (settings), `task_run` (runs), `task_run_log` (their log lines)                |
| `@dafne/contracts` (`tasks.ts`)                | The API's bodies, queries and responses                                               |
| `@dafne/frontend-tasks`                        | The admin pages' components, reads (`./server`, `tasksFetch`, `TASKS_URL`) and actions |
| Redis (`REDIS_URL`)                            | The queue (`dafne:sales-tasks:*`) and the cron schedules (BullMQ job schedulers)       |

## How a run goes

```
schedule (cron, in Redis) ──┐
admin: POST /tasks/:key/run ─┼─▶ task_run (queued) ─▶ queue ─▶ worker ─▶ running ─▶ succeeded | failed
sales-api: TasksClient ──────┘
```

- **One run of a task at a time.** A partial unique index,
  `task_run_active_idx` (`task_key` where `status in ('queued',
  'running')`), allows one queued or running run per task. A trigger while
  one is active is recorded as a **skipped** run: an admin gets a 409
  (`tasks.alreadyRunning`), `TasksClient.trigger` returns `skipped: true`,
  and a schedule's tick is skipped. Different tasks run in parallel, up to
  `TASKS_CONCURRENCY` (default 4) per instance.
- **The outcome is in Postgres**, not in BullMQ: the job always completes
  and is removed. What the handler returns is the run's `result` (JSON),
  what it throws its `error` and `error_stack`.
- **Timeouts**: past `timeoutSeconds` the run fails (`tasks.run.timedOut`)
  and `ctx.signal` is aborted. The handler should pass it on (fetch,
  queries) or check it: JavaScript can't stop it otherwise.
- **Lost runs**: if the app stops mid-run, the run stays `running`. At
  startup, and in the daily `tasks.cleanup`, runs older than a minute whose
  job is gone or over are failed (`tasks.run.workerLost`), so the task can
  run again. A stalled job (the worker died) is retried by BullMQ and the
  run starts over.
- **Several instances** of `apps/sales-tasks` are fine: a schedule fires
  once (Redis), and the index keeps one run per task.

## Settings and schedules

A task's settings live in `tasks.task`: `cron` (null: only when started),
`timezone`, `enabled`, `timeoutSeconds`. At startup the tasks app writes a
row for each task in code with the defaults of its `@Task`, and keeps them
in line with the code until an admin changes them (`customized`; "Restore
defaults" puts it back). Then it turns each row into a BullMQ job scheduler
(`task:<key>`), and removes those of tasks no longer in code. An admin's
change re-syncs that task's scheduler at once.

A task turned off has no scheduled runs and refuses other backends'
triggers (409 `tasks.disabled`); admins can still start it.

## Writing a task

A provider with `@Task`, implementing `TaskHandler`, in the feature lib it
belongs to:

```ts
import { Task, type TaskContext, type TaskHandler } from '@dafne/backend-tasks';

@Task({ key: 'quotations.expire', cron: '0 2 * * *', timeoutSeconds: 600 })
@Injectable()
export class ExpireQuotationsTask implements TaskHandler<{ before?: string }, { expired: number }> {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async run(ctx: TaskContext<{ before?: string }>) {
    await ctx.log.info('Expiring quotations');
    const expired = 0; // …the work, checking ctx.signal between steps
    return { expired };
  }
}
```

- **Key**: dot-separated lowercase words, unique; checked at startup with
  the cron pattern, time zone and timeout.
- **Register it** in a tasks-only module of its lib (e.g.
  `ActivitiesTasksModule`, in `src/tasks/`), exported from a `./tasks`
  entry of the lib's `package.json` (`@dafne/backend-activities/tasks`),
  and import that module in `SalesTasksModule`: the worker finds every
  `@Task` provider of the app. The entry keeps the lib's controllers and
  their modules out of the tasks app. The app must list the lib, and the
  runtime dependencies of what the entry imports.
- **Writes go the usual way**: a status change through the record's state
  machine (the change log, the row locked), not a bulk `UPDATE`. A tasks
  module can build a state machine of its own with only the transitions
  it makes (`QuotationsTasksModule`: `sent → expired`), reusing the
  resource's `StateTransition` and change-log hook.
- **Name it** in `@dafne/frontend-tasks` (`src/messages/en.ts` and
  `it.ts`, `names.<key>.name` and `.description`, `quotations.expire` →
  `names.quotations.expire`); without them the pages show the key.
- `ctx.log.debug|info|warn|error(message, data?)` writes the run's log (the
  admins see it) and the app's log. Log ids, never customer data.
- `ctx.payload` is what the trigger passed; `ctx.trigger`,
  `ctx.triggeredBy` and `ctx.source` say who started it.

## Sending emails from a task

A task doesn't call Resend: it enqueues each email with `EmailsClient`
(`@dafne/backend-notifications`, `EmailsClientModule`; `TasksModule`
imports it), and `EmailsWorker` sends them, in `apps/sales-tasks` too
(`EmailsWorkerModule`). The emails' queue (`dafne:emails:*`) is apart from
the tasks' one: each email is retried on its own (6 attempts, exponential
backoff from 30 s; a 4xx from Resend other than 429 fails at once), sent
within Resend's rate limit, and outlives the run's timeout.

```ts
await this.emails.enqueue({
  key: `activities.reminder/${activity.id}/${activity.dueDate.toISOString()}`,
  to: user.email,
  templateId,
  variables: { name: user.name },
});
```

**Which template**: the admins set each event's Resend template, by
language, under Settings → Email templates (`notifications.email_template`,
the `EmailTemplate` permissions; subject and body stay in Resend). A
sender asks `EmailTemplateResolver.templateIdFor(event, language)`
(provided by `EmailsClientModule`): the template in that language, else
in the default one (`en`), else null, and then falls back to its env var
(`EMAIL_TEMPLATE_QUOTATION_SENT`, `EMAIL_TEMPLATE_ACTIVITY_REMINDER`). A
new event goes in `EMAIL_TEMPLATE_EVENTS` (`@dafne/contracts`, with the
variables it sends) and in the frontend's event labels.

**Variables** are strings the template shows as they are: the sender
formats dates and amounts in the recipient's language (`documentFilters`
of `@dafne/backend-documents`, as the PDFs), so a Resend template needs no
formatting. Each event's list is in `EMAIL_TEMPLATE_EVENTS`' comment.
**Sender**: `EMAIL_FROM` (sales-tasks, e.g. `Dafne <noreply@example.com>`,
its domain verified in Resend) when set, else the template's own.

The `key` names the email for good: `enqueue` records it in
`notifications.email` first (unique), so a key already sent, or whose job
is still waiting or running, is skipped (`enqueue` returns `false`) and a
task run again sends nothing twice. A key whose email failed (or whose job
finished without sending it) is queued again, with the new data: running
the task again retries what it couldn't send, e.g. once a Resend template
is fixed (not from a transaction: there it's skipped). It's also the job's id and Resend's Idempotency-Key. The
worker writes each attempt's outcome on that row (`queued`, `sent`,
`failed`, Resend's id, the last error): the run's result says how many
were enqueued, the table how many were delivered.

**From a transaction** (a state machine's hook, a CRUD hook), pass it:
`enqueue(email, { tx })`. The row is then part of the caller's writes and
the job waits 2 s; the worker sends only an email whose row is there, so
it waits for the commit (retrying) and drops the email if the transaction
rolled back. `SendQuotationPdfToCustomer` (draft → sent) does this, with
the quotation's PDF, rendered in `sales-api` with the user's rules, as a
base64 attachment (it sits in Redis until sent: keep attachments small).

**Housekeeping**: `notifications.cleanup` (daily at 3:30, in
`@dafne/backend-notifications/tasks`) fails the queued emails older than a
day whose job is gone, and deletes the rows of emails sent or failed more
than `NOTIFICATIONS_RETENTION_DAYS` (default 90) ago. A deleted key can be
enqueued again: keep the retention longer than any task looks back.

## Starting a task from another backend

Import `TasksClientModule` (`apps/sales-api` does) and inject `TasksClient`:

```ts
const { runId, skipped } = await this.tasks.trigger('quotations.expire', {
  actor: session.user, // or none
  source: 'sales',
  payload: { before: '2026-01-01' },
});
```

It records the run and queues it; it doesn't wait for it. A 404 for an
unknown task (the tasks app writes the rows when it starts), a 409 for one
turned off.

## The admins' API (`apps/sales-tasks`)

Admins of the sales app (`app_access` role `admin`) or global admins, with
the session cookie (`SessionModule.forRoot({ app: 'sales' })`):

| Route                     | What                                                       |
| ------------------------- | ---------------------------------------------------------- |
| `GET /tasks`              | Every task: settings, next run, last run                   |
| `GET /tasks/:key`         | A task, plus who changed it last                           |
| `PUT /tasks/:key`         | Replaces its settings (`updateTaskBodySchema`)             |
| `POST /tasks/:key/reset`  | Back to the code's settings                                |
| `POST /tasks/:key/run`    | Starts a run now (409 when one is queued or running)       |
| `GET /tasks/:key/runs`    | Its runs, newest first (`limit`, `offset`, `status`)       |
| `GET /task-runs/:id`      | A run with its payload, result, error and log              |

The frontend calls it from the server with `tasksFetch` (`TASKS_URL`,
default `http://localhost:3002`).

## Housekeeping

`tasks.cleanup` (daily at 3:00) fails lost runs and deletes finished runs
older than `TASKS_RETENTION_DAYS` (default 30) with their logs.
