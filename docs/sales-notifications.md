# Sales notifications

The sales app sends its emails through the [notifications](notifications.md)
platform: quotations and invoices to their customer (with their PDF), and
activities' reminders to their assignee.

| Piece | Where |
| ----- | ----- |
| `EmailsClientModule`, `EmailTemplatesModule` (`/email-templates`) | `apps/sales-api` |
| `EmailsWorkerModule`, `NotificationsTasksModule` (`notifications.cleanup`) | `apps/sales-tasks` ([Sales tasks](sales-tasks.md)) |
| `@dafne/frontend-notifications` (Settings → Email templates, `/email-templates`) | `apps/sales-web` |

## Events

| Event               | Sent when                                     | To                       | Language                   | Variables                                                         | Attachment        | Env var (fallback)                              |
| ------------------- | --------------------------------------------- | ------------------------ | -------------------------- | ----------------------------------------------------------------- | ----------------- | ----------------------------------------------- |
| `quotation.sent`    | a quotation goes draft → sent                 | the customer             | the customer's             | `quotationId`, `customerName`, `validUntil`, `total`, `senderName` | the quotation's PDF | `EMAIL_TEMPLATE_QUOTATION_SENT` (sales-api)     |
| `invoice.sent`      | an invoice goes to sent                       | the customer             | the customer's             | `invoiceId`, `customerName`, `total`, `senderName`, `salesOrderId` | the invoice's PDF | `EMAIL_TEMPLATE_INVOICE_SENT` (sales-api)       |
| `activity.reminder` | daily task: an open activity due in two days  | the activity's assignee  | `en` (users have no language) | `name`, `activity`, `type`, `dueDate`, `loginUrl`                 | none              | `EMAIL_TEMPLATE_ACTIVITY_REMINDER` (sales-tasks) |

When neither the app nor the env var sets a template, `quotation.sent` and
`invoice.sent` use a built-in Resend id (`quotation`, `invoice`);
`activity.reminder` has none: its task fails, and says so in the run's log.

## Sending a quotation or an invoice

The state machine's hooks `SendQuotationPdfToCustomer`
(`@dafne/backend-quotations`, draft → sent) and `SendInvoicePdfToCustomer`
(`@dafne/backend-invoices`, draft → sent) render the record's [PDF](sales-documents.md)
in `sales-api`, with the user's rules, and enqueue the email in the
transition's transaction (`enqueue(email, { tx })`): if the email can't be
queued (409), or the resource has no document template (404
`documents.noTemplate`), the transition fails and the record stays a draft. Their
keys (`quotations.sent/<id>/<random>`, `invoices.sent/<id>/<random>`)
carry a random part, so sending a record again sends a new email.

## Activity reminders

`activities.reminder` ([Sales tasks](sales-tasks.md#its-tasks)) emails each
assignee their open activities due in two days, with the key
`activities.reminder/<id>/<due date>`: running it again sends nothing twice.

## Configuration

| Variable                           | App                        | What                                                          |
| ---------------------------------- | -------------------------- | ------------------------------------------------------------- |
| `REDIS_URL`                        | sales-api, sales-tasks     | The queue's Redis (default `redis://localhost:6379`)          |
| `RESEND_API_KEY`                   | sales-tasks                | Resend's API key, for the worker                              |
| `EMAIL_FROM`                       | sales-tasks                | The sender, else each template's own                          |
| `EMAIL_TEMPLATE_QUOTATION_SENT`    | sales-api                  | `quotation.sent`'s template when none is set (else `quotation`) |
| `EMAIL_TEMPLATE_INVOICE_SENT`      | sales-api                  | `invoice.sent`'s template when none is set (else `invoice`)   |
| `EMAIL_TEMPLATE_ACTIVITY_REMINDER` | sales-tasks                | `activity.reminder`'s template when none is set               |
| `NOTIFICATIONS_RETENTION_DAYS`     | sales-tasks                | How long `notifications.email` keeps sent and failed rows (90) |
