# Sales tasks

`apps/sales/tasks` (`@dafne/sales-tasks`) is the sales app's tasks app: a
NestJS app that runs the sales app's [scheduled tasks](tasks.md) and sends
the emails every backend enqueued. It listens on port 3002
(`https://sales-tasks.dafne.localhost` under `pnpm dafne dev`).

- It runs `TasksModule` of `@dafne/backend-tasks`: the BullMQ worker (queue
  `dafne:sales-tasks:*`), the schedules and the admins' API (`/tasks`,
  `/task-runs/:id`).
- Its admins are those of the sales app (`SessionModule.forRoot({ app:
  'sales' })`, `app_access` role `admin`) and the global ones. They see the
  tasks in `apps/sales/web` under **Admin › Scheduled tasks**
  (`/admin/tasks`), which calls the API from the server (`tasksFetch`,
  `TASKS_URL`, default `http://localhost:3002`).
- `apps/sales/api` starts tasks with `TasksClient` (`TasksClientModule`).

## Its modules

`SalesTasksModule` (`src/sales-tasks.module.ts`) imports:

| Module                                                     | What                                                              |
| ---------------------------------------------------------- | ----------------------------------------------------------------- |
| `TasksModule` (`@dafne/backend-tasks`)                     | Worker, schedules, admins' API, `tasks.cleanup`                   |
| `ActivitiesTasksModule` (`@dafne/backend-activities/tasks`) | `activities.reminder`                                            |
| `QuotationsTasksModule` (`@dafne/backend-quotations/tasks`) | `quotations.expiry`, with its own state machine (`sent → expired`) |
| `NotificationsTasksModule` (`@dafne/backend-notifications/tasks`) | `notifications.cleanup`                                    |
| `EmailsWorkerModule` (`@dafne/backend-notifications`)      | `EmailsWorker`: sends the emails the tasks and `sales-api` enqueue (Resend), see [Notifications](notifications.md) |

Plus the database (`DatabaseModule.forRoot` with the sales relations: the
`tasks` schema and the data the tasks work on), the logger and the
session.

## Its tasks

| Key                     | Default schedule | Lib                            | What                                                                                     |
| ----------------------- | ---------------- | ------------------------------ | ---------------------------------------------------------------------------------------- |
| `quotations.expiry`     | daily at 0:05    | `@dafne/backend-quotations`    | Sent quotations past their `validUntil` become expired, each through the state machine    |
| `tasks.cleanup`         | daily at 3:00    | `@dafne/backend-tasks`         | Fails lost runs, deletes finished runs older than `TASKS_RETENTION_DAYS`                 |
| `notifications.cleanup` | daily at 3:30    | `@dafne/backend-notifications` | Fails queued emails whose job is gone, deletes old emails' rows ([Notifications](notifications.md#housekeeping)) |
| `activities.reminder`   | daily at 18:02   | `@dafne/backend-activities`    | Emails each assignee their open activities due in two days                               |

Admins can change each schedule, turn a task off or start it now.

## Adding a task

Write it in its feature lib, in the lib's tasks-only module
([Writing a task](tasks.md#writing-a-task)), then:

1. import that module (from the lib's `./tasks` entry) in
   `SalesTasksModule`;
2. list the lib, and the runtime dependencies of what the entry imports, in
   `apps/sales/tasks/package.json` (rspack bundles the `@dafne/*` sources,
   not npm packages);
3. name it in `@dafne/frontend-tasks`' messages.

## Configuration

`apps/sales/tasks/.env.example`:

| Variable                             | What                                                                             |
| ------------------------------------ | -------------------------------------------------------------------------------- |
| `PORT`                               | 3002                                                                             |
| `DATABASE_URL`                       | The Dafne database (the `tasks` schema and the sales data the tasks work on)     |
| `AUTH_URL`                           | `apps/auth/api`, for the admins' sessions                                            |
| `REDIS_URL`                          | The queues' Redis (tasks and emails)                                             |
| `TASKS_CONCURRENCY`                  | Runs of different tasks at once, per instance (default 4)                        |
| `TASKS_RETENTION_DAYS`               | Finished runs kept (default 30)                                                  |
| `RESEND_API_KEY`, `EMAIL_FROM`       | The emails' worker: Resend's key, the sender (empty: the template's own)        |
| `EMAIL_TEMPLATE_ACTIVITY_REMINDER`   | `activities.reminder`'s Resend template when Settings › Email templates has none |
| `NOTIFICATIONS_RETENTION_DAYS`       | Emails' rows kept (default 90)                                                   |
| `MIGRATE_ON_START`, `MIGRATIONS_DATABASE_URL` | Apply every schema's migrations before starting ([Databases](databases.md)) |
| `LOG_*`, `OTEL_EXPORTER_OTLP_*`      | Logs and telemetry ([Logs and observability](observability.md))                  |

## Running and deploying

- `app.enableShutdownHooks()` (`main.ts`): SIGTERM lets the runs in
  progress end; a run cut short is failed at the next start.
- Several instances are fine: a schedule fires once, and one run per task
  at a time is kept by the database.
