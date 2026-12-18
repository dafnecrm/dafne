# Notifications (emails)

The notifications area sends the apps' emails (a document sent to its
customer, a reminder to a user). For now notifications are emails only,
sent with [Resend](https://resend.com):

1. **A sender enqueues the email** with `EmailsClient`, from any backend (a
   state machine's hook in an app's API, a task in its tasks app).
   The email goes into a BullMQ queue (`emails`, Redis at `REDIS_URL`, keys
   `dafne:emails:*`), apart from the tasks' one.
2. **`EmailsWorker` sends it**, in the app's tasks app, with Resend,
   retrying on its own, and writes the outcome in `notifications.email`.
3. **The text lives in Resend.** Subject and body are Resend templates; the
   admins only choose, under Settings → Email templates, which Resend
   template each event uses in each language.

This page describes what every app shares; each app's events and settings
are in its page ([Sales notifications](sales-notifications.md)).

The sign-up verification email is not part of it: `@dafne/backend-auth`
sends it in `apps/auth/api`.

## Pieces

| Piece                                  | Where                                     | What                                                                                   |
| -------------------------------------- | ----------------------------------------- | -------------------------------------------------------------------------------------- |
| `EmailsClientModule`                   | any backend (with its `DatabaseModule`)   | The queue, `EmailsClient.enqueue(…)` and `EmailTemplateResolver.templateIdFor(event, language)` |
| `EmailTemplatesModule`                 | the app's API                             | The email templates' API (`/email-templates`, the `EmailTemplate` permissions)         |
| `EmailsWorkerModule`                   | the app's tasks app                       | `EmailsWorker` and `EmailsService` (Resend's client, `RESEND_API_KEY`)                  |
| `NotificationsTasksModule` (`./tasks`) | the app's tasks app                       | The `notifications.cleanup` task                                                       |
| `@dafne/backend-database-notifications` | the schema package                       | The `notifications` schema: `email`, `email_template`, migrations                       |
| `@dafne/frontend-notifications`        | the app's frontend                        | The Email templates pages (`/email-templates`)                                         |

All of the backend's are in `@dafne/backend-notifications` (area
`notifications`: it may use platform, auth and tasks, and core and the
apps' areas use it). Its `NotificationsModule` (`EmailsService` called at once, no
queue) is no longer used by the apps: enqueue with `EmailsClient`.

## Email templates

Dafne doesn't store any email's subject or body: those are written in
Resend, with its editor, as templates with variables. Dafne stores, in
`notifications.email_template`, **which Resend template each event's
emails use in each language**:

| Field                | What                                                                 |
| -------------------- | -------------------------------------------------------------------- |
| `event`              | The event (e.g. `quotation.sent`; `EMAIL_TEMPLATE_EVENTS`)           |
| `language`           | The recipient's language (`en`, `it`)                                |
| `resendTemplateId`   | The Resend template's id (or alias)                                  |
| `description`        | A note for the admins, optional                                      |

One template per event and language (a second one is refused, 409).
Deleting one is logical: the row stays, with `deleted_at`, and the pair
is free again.

**Managing them**: in the app, Settings → Email templates
(`/email-templates`). Every signed-in user can see them; adding, changing
and deleting take the `EmailTemplate` permissions (`create`, `update`,
`delete`), which admins have ([Permissions](auth-permissions.md)).
The page also lists who added and last changed each one.

**Which template an email uses**: the sender asks
`EmailTemplateResolver.templateIdFor(event, language)`:

1. the template of the event in the recipient's language;
2. else the one in the default language (`en`);
3. else the sender's env var (`EMAIL_TEMPLATE_<EVENT>`);
4. else whatever the sender falls back to: a built-in Resend id, or none
   (then the sender fails, and says why).

A change takes effect on the next email: nothing is cached and nothing
needs a restart. An email already queued keeps the template it was queued
with.

## Events

An event is a kind of email (`EMAIL_TEMPLATE_EVENTS` in `@dafne/contracts`,
with the variables it sends); each app lists its own
([Sales notifications](sales-notifications.md#events)).

**Variables** are strings the template shows as they are: the sender
formats dates and amounts in the recipient's language (`documentFilters`
of `@dafne/backend-documents`, as the PDFs: `31 dic 2026`,
`12.500,00 €`), so a Resend template needs no formatting. Write them in the
Resend template as Resend's variables (`{{{customerName}}}`).

**Sender**: `EMAIL_FROM` (the tasks app, e.g. `Dafne <noreply@example.com>`,
its domain verified in Resend) when set, else the template's own.

## The API

`EmailTemplatesModule`, in the app's API: a CRUD resource
(`CrudController`), with the contract in
`@dafne/contracts` (`email-templates.ts`):

| Route                          | What                                                                    |
| ------------------------------ | ----------------------------------------------------------------------- |
| `GET /email-templates`         | The list (`Page`), filtered by `id`, `event`, `language`, `resendTemplateId`, `description`, sorted by `sortBy`/`sortDirection` |
| `GET /email-templates/:id`     | One, with `createdBy` and `updatedBy`                                   |
| `POST /email-templates`        | Adds one (`emailTemplateBodySchema`); `@Can('create', 'EmailTemplate')` |
| `PUT /email-templates/:id`     | Replaces it; `@Can('update', 'EmailTemplate')`                          |
| `DELETE /email-templates/:id`  | Logical delete (204); `@Can('delete', 'EmailTemplate')`                 |

## Sending an email

Import `EmailsClientModule` and inject `EmailsClient` (and
`EmailTemplateResolver`, to pick the template):

```ts
const templateId =
  (await this.templates.templateIdFor('activity.reminder', DEFAULT_LANGUAGE)) ||
  this.config.get<string>('EMAIL_TEMPLATE_ACTIVITY_REMINDER');

await this.emails.enqueue({
  key: `activities.reminder/${activity.id}/${activity.dueDate.toISOString()}`,
  to: user.email,
  templateId,
  variables: { name: user.name },
});
```

**The `key`** names the email for good: `enqueue` records it in
`notifications.email` first (unique), so a key already sent, or whose job
is still waiting or running, is skipped (`enqueue` returns `false`), and a
task run again sends nothing twice. A key whose email failed (or whose job
finished without sending it) is queued again, with the new data: running
the task again retries what it couldn't send, e.g. once a Resend template
is fixed (not from a transaction: there it's skipped). The key is also the
job's id (`:` becomes `/`) and Resend's Idempotency-Key. An email that must
go out each time (a quotation sent twice) puts a random part in its key.

**From a transaction** (a state machine's hook, a CRUD hook), pass it:
`enqueue(email, { tx })`. The row is then part of the caller's writes and
the job waits 2 s; the worker sends only an email whose row is there, so
it waits for the commit (retrying) and drops the email if the transaction
rolled back. A document sent to its customer does this, with its PDF
(e.g. `SendQuotationPdfToCustomer`, [Sales notifications](sales-notifications.md)).

**Attachments**: `{ filename, content }`, the content base64. The job's
data sits in Redis until sent (and 7 days after failing): keep attachments
small.

Log keys and ids, never addresses nor contents.

## Delivery

`EmailsWorker` (in the app's tasks app) sends each job with Resend:

- **Retries**: 6 attempts, exponential backoff from 30 s (30 s, 1 m, 2 m,
  4 m…). A 4xx from Resend other than 429 (a template that doesn't exist, a
  refused address) fails at once.
- **Rate**: at most 2 emails per second across the workers, Resend's
  default limit.
- **Outcome**: each attempt is written on the key's row of
  `notifications.email`:

| Column                         | What                                                 |
| ------------------------------ | ---------------------------------------------------- |
| `key`, `template_id`           | What the email is about, and the Resend template     |
| `status`                       | `queued`, `sent` or `failed` (after the last attempt) |
| `attempts`                     | Attempts made so far                                 |
| `resend_id`                    | Resend's id, once sent (find it in Resend's logs)    |
| `error`                        | Why the last attempt failed                          |
| `queued_at`, `sent_at`, `failed_at` | When                                            |

The table holds no addresses nor contents. A task's result says how many
emails it enqueued; the table says how many were delivered:

```sql
SELECT status, count(*) FROM notifications.email
WHERE queued_at > now() - interval '1 day' GROUP BY status;
```

Sent jobs leave Redis at once, failed ones after 7 days.

## Housekeeping

`notifications.cleanup` (daily at 3:30, a [scheduled task](tasks.md) of
the app's tasks app) marks as failed the queued emails older than a day
whose job is gone, and deletes the rows of emails sent or failed more than
`NOTIFICATIONS_RETENTION_DAYS` (default 90) ago. A deleted key can be
enqueued again: keep the retention longer than any task looks back.

## Adding an event

1. Add it to `EMAIL_TEMPLATE_EVENTS` in `@dafne/contracts`
   (`email-templates.ts`), with its variables in the comment above it.
   The column `event` is a text enum: no migration needed.
2. Label it in `@dafne/frontend-notifications`
   (`src/email-templates/messages/en.ts` and `it.ts`, `event.<a>.<b>`).
3. In the sender: `templateIdFor('<event>', language)`, then its env var
   (`EMAIL_TEMPLATE_<EVENT>`, in the app's `.env.example`), then enqueue
   with a key that names the email.
4. Create the Resend template(s) and add them under Settings → Email
   templates.

## Configuration

| Variable                           | App          | What                                                          |
| ---------------------------------- | ------------ | ------------------------------------------------------------- |
| `REDIS_URL`                        | API, tasks app | The queue's Redis (default `redis://localhost:6379`)        |
| `RESEND_API_KEY`                   | tasks app    | Resend's API key, for the worker                              |
| `EMAIL_FROM`                       | tasks app    | The sender, else each template's own                          |
| `EMAIL_TEMPLATE_<EVENT>`           | the sender's | An event's template when none is set in the app               |
| `NOTIFICATIONS_RETENTION_DAYS`     | tasks app    | How long `notifications.email` keeps sent and failed rows (90) |

Each app's values: [Sales notifications](sales-notifications.md#configuration).
