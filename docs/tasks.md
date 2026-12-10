# Scheduled tasks

`@dafne/backend-tasks` runs an app's background jobs on BullMQ: on a
schedule (cron), when an admin starts one, or when another backend asks.
Each app hosts them in a tasks app of its own, which runs the worker, keeps
the schedules and serves the admins' API; admins see the tasks in the
frontend: settings, runs, logs and errors. This page describes what every
tasks app shares; the apps are in their own pages
([Sales tasks](sales-tasks.md)).

## Pieces

| Piece                                            | What                                                                                  |
| ------------------------------------------------ | ------------------------------------------------------------------------------------- |
| `@dafne/backend-tasks`                           | `@Task`, `TaskHandler`, `TasksModule` (the tasks app's side: worker, schedules, admins' API), `TasksClientModule` / `TasksClient` (any backend) |
| `@dafne/backend-database-tasks` (schema `tasks`) | `task` (settings), `task_run` (runs), `task_run_log` (their log lines)                |
| `@dafne/contracts` (`tasks.ts`)                  | The API's bodies, queries and responses                                               |
| `@dafne/frontend-tasks`                          | The admin pages' components, reads (`./server`, `tasksFetch`, `TASKS_URL`) and actions |
| Redis (`REDIS_URL`)                              | The queue (`TASKS_QUEUE`, keys prefixed `dafne:`) and the cron schedules (BullMQ job schedulers) |

## How a run goes

```
schedule (cron, in Redis) ───┐
admin: POST /tasks/:key/run ─┼─▶ task_run (queued) ─▶ queue ─▶ worker ─▶ running ─▶ succeeded | failed
a backend: TasksClient ──────┘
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
- **Several instances** of a tasks app are fine: a schedule fires once
  (Redis), and the index keeps one run per task.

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

@Task({ key: 'invoices.remind', cron: '0 2 * * *', timeoutSeconds: 600 })
@Injectable()
export class RemindInvoicesTask implements TaskHandler<{ before?: string }, { reminded: number }> {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async run(ctx: TaskContext<{ before?: string }>) {
    await ctx.log.info('Reminding invoices');
    const reminded = 0; // …the work, checking ctx.signal between steps
    return { reminded };
  }
}
```

- **Key**: dot-separated lowercase words, unique; checked at startup with
  the cron pattern, time zone and timeout.
- **Register it** in a tasks-only module of its lib (in `src/tasks/`),
  exported from a `./tasks` entry of the lib's `package.json`
  (`@dafne/backend-<lib>/tasks`). The entry keeps the lib's controllers
  and their modules out of the tasks app. Then the tasks app imports that
  module: its worker finds every `@Task` provider of the app (see the
  app's page, e.g. [Sales tasks](sales-tasks.md#adding-a-task)).
- **Writes go the usual way**: a status change through the record's state
  machine (the change log, the row locked), not a bulk `UPDATE`. A tasks
  module can build a state machine of its own with only the transitions
  it makes, reusing the resource's `StateTransition` and change-log hook.
- **Name it** in `@dafne/frontend-tasks` (`src/messages/en.ts` and
  `it.ts`, `names.<key>.name` and `.description`, `invoices.remind` →
  `names.invoices.remind`); without them the pages show the key.
- `ctx.log.debug|info|warn|error(message, data?)` writes the run's log (the
  admins see it) and the app's log. Log ids, never customer data.
- `ctx.payload` is what the trigger passed; `ctx.trigger`,
  `ctx.triggeredBy` and `ctx.source` say who started it.

## Sending emails from a task

A task doesn't call Resend: it enqueues each email with `EmailsClient`
(`@dafne/backend-notifications`, `EmailsClientModule`; `TasksModule`
imports it), and `EmailsWorker` sends them, in the app that hosts it.
The email's `key` makes a run again send nothing twice:

```ts
await this.emails.enqueue({
  key: `invoices.remind/${invoice.id}/${invoice.dueDate.toISOString()}`,
  to: user.email,
  templateId,
  variables: { name: user.name },
});
```

Templates, keys, retries, the outcome and the cleanup are in
[Notifications](notifications.md).

## Starting a task from another backend

Import `TasksClientModule` and inject `TasksClient`:

```ts
const { runId, skipped } = await this.tasks.trigger('invoices.remind', {
  actor: session.user, // or none
  source: 'invoices',
  payload: { before: '2026-01-01' },
});
```

It records the run and queues it; it doesn't wait for it. A 404 for an
unknown task (the tasks app writes the rows when it starts), a 409 for one
turned off.

## The admins' API

`TasksModule` serves it, to the admins of the tasks app's app (`app_access`
role `admin` for the app of its `SessionModule.forRoot({ app })`) and to
global admins, with the session cookie:

| Route                     | What                                                       |
| ------------------------- | ---------------------------------------------------------- |
| `GET /tasks`              | Every task: settings, next run, last run                   |
| `GET /tasks/:key`         | A task, plus who changed it last                           |
| `PUT /tasks/:key`         | Replaces its settings (`updateTaskBodySchema`)             |
| `POST /tasks/:key/reset`  | Back to the code's settings                                |
| `POST /tasks/:key/run`    | Starts a run now (409 when one is queued or running)       |
| `GET /tasks/:key/runs`    | Its runs, newest first (`limit`, `offset`, `status`)       |
| `GET /task-runs/:id`      | A run with its payload, result, error and log              |

The frontend calls it from the server with `@dafne/frontend-tasks`'
`tasksFetch`, at `TASKS_URL`.

## Housekeeping

`tasks.cleanup` (part of `TasksModule`, daily at 3:00) fails lost runs and
deletes finished runs older than `TASKS_RETENTION_DAYS` (default 30) with
their logs.
