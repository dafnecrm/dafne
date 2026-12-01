# @dafne/backend-notifications

Notifications. For now, emails, sent with [Resend](https://resend.com)
through a BullMQ queue (`emails`, Redis at `REDIS_URL`, keys
`dafne:emails:*`): the activities' reminders, the sent quotations' PDFs.
The verification email is still sent by `@dafne/backend-auth`.
`NotificationsModule` (`EmailsService` at once, no queue) is no longer
used by the apps: enqueue with `EmailsClient`.

| Piece                  | Where               | What                                                                 |
| ---------------------- | ------------------- | -------------------------------------------------------------------- |
| `EmailsClientModule`   | any backend (with its `DatabaseModule`) | The queue and `EmailsClient.enqueue({ key, to, templateId, variables })` |
| `EmailsWorkerModule`   | only `apps/sales-tasks` | `EmailsWorker` and `EmailsService` (`RESEND_API_KEY`)             |
| `NotificationsTasksModule` (`./tasks`) | only `apps/sales-tasks` | `notifications.cleanup`: lost jobs, old rows (`NOTIFICATIONS_RETENTION_DAYS`, 90) |
| `EmailsService`        | the worker          | Resend's client; throws `EmailSendError` when Resend answers with one |

- **`key`** names the email for good (e.g.
  `activities.reminder/42/2026-12-03T…`): `enqueue` inserts it in
  `notifications.email` (`@dafne/backend-database-notifications`) first,
  and skips a key already there (returns `false`), whatever came of it.
  It's also the job's id (`:` becomes `/`, BullMQ refuses it in ids) and
  Resend's Idempotency-Key.
- **In a transaction**: `enqueue(email, { tx })` writes the row in the
  caller's transaction and delays the job 2 s. The worker sends only an
  email whose row exists: it retries until the commit, and drops the email
  at the last attempt if the transaction rolled back. Never sends a row
  already `sent`.
- **Attachments**: `{ filename, content }`, content base64 (job data is
  JSON and sits in Redis: keep them small).
- **Outcome**: the worker writes each attempt on the key's row: `sent`
  (Resend's id) or, after the last attempt, `failed` (the last error). No
  addresses nor contents in the table.
- **Retries**: 6 attempts, exponential backoff from 30 s. A 4xx other
  than 429 (a bad template, a refused address) fails at once
  (`UnrecoverableError`). Sent jobs leave Redis at once, failed ones after
  7 days.
- **Rate**: at most 2 emails per second across the workers (BullMQ's
  limiter), Resend's default limit.
- Log keys and ids, never addresses.

See `docs/tasks.md`, "Sending emails from a task".

## Tasks

From the monorepo root:

```sh
pnpm nx test @dafne/backend-notifications
pnpm nx lint @dafne/backend-notifications
pnpm nx typecheck @dafne/backend-notifications
```
