# The sales app

The sales app is Dafne's first [app](apps.md): customers, quotations,
sales orders and invoices, for back-office staff and sales reps.

Its API and its tasks app check sessions with
`SessionModule.forRoot({ app: 'sales' })`, and the name keys its
`app_access` rows and its groups' permissions. Its users are those with
`sales` in `app_access` (a user created from sales-web gets it, one who
signs up through `DEFAULT_APPS`).

## From quotation to invoice

```
quotation ── accepted ──▶ sales order ── completed ──▶ invoice
draft → sent → accepted    draft → open → completed    draft → sent → paid
```

- A [quotation](sales-quotations.md) is sent to the customer (its PDF by
  email); accepting it creates its sales order, at its prices.
- A [sales order](sales-orders.md) can also be made by hand; completing it
  creates its invoice, at its prices.
- An [invoice](sales-invoices.md) is sent to the customer (its PDF by
  email), then paid or cancelled; more invoices can bill the order's items
  not invoiced yet.

Each is a CRUD resource with a state machine, a change log, a PDF and
the [data scope](sales-data-scope.md); its items are priced by the
[sales pricing](sales-pricing.md) rules.

## Projects

| Project | Folder | Port (`dafne dev`) | What |
| ------- | ------ | ------------------ | ---- |
| `@dafne/sales-api`   | `apps/sales-api`   | 3000, `https://sales-api.dafne.localhost`   | The API: the core and sales libs, `SessionModule.forRoot({ app: 'sales' })` |
| `@dafne/sales-tasks` | `apps/sales-tasks` | 3002, `https://sales-tasks.dafne.localhost` | Scheduled tasks and the emails' worker, `SessionModule.forRoot({ app: 'sales' })` for its admins ([Sales tasks](sales-tasks.md)) |
| `@dafne/sales-web`   | `apps/sales-web`   | 4000, `https://sales-web.dafne.localhost`   | The Next.js frontend |

## Its area and schema

The `sales` area (`packages/backend/sales/*`, `packages/frontend/sales/*`)
may use platform, auth, tasks, notifications and core
([Project boundaries](boundaries.md#backend-areas)):

| Backend lib | Frontend lib | What |
| ----------- | ------------ | ---- |
| `@dafne/backend-quotations`        | `@dafne/frontend-quotations`        | Quotations, their state machine, PDF and email |
| `@dafne/backend-sales-orders`      | `@dafne/frontend-sales-orders`      | Sales orders, their state machine and PDF |
| `@dafne/backend-invoices`          | `@dafne/frontend-invoices`          | Invoices, their state machine, PDF and email |
| `@dafne/backend-sales-order-types` | `@dafne/frontend-sales-order-types` | The order types (translated) |
| `@dafne/backend-sales-pricing`     | `@dafne/frontend-sales-pricing`     | The sales price conditions ([Sales pricing](sales-pricing.md)) |
| `@dafne/backend-assistant-sales`   | —                                   | The assistant's sales tools ([Sales assistant](sales-assistant.md)) |
| `@dafne/backend-dashboard`         | —                                   | The dashboard's figures |
| `@dafne/backend-database-sales`    | —                                   | The `sales` schema: tables, relations (merging core's), migrations |

The `sales` schema holds the order types, quotations, sales orders and
invoices, with their items; their foreign keys point to `core` and `auth`
([Databases](databases.md)).

## Roles

Besides admins (`admin` in `app_access`, or global), the users' roles say
what they do: back-office staff (`backoffice`) and sales reps (`salesrep`),
whom the user pickers list. Sales reps see only their own records
([Sales data scope](sales-data-scope.md)); what each user may write comes
from their user groups' permissions ([Permissions](auth-permissions.md)).

## Database role

In production `sales-api` and `sales-tasks` connect as `dafne_sales`
([Roles and grants](databases.md#roles-and-grants)). Run once, after the
first `db migrate`, as a superuser or as `dafne`:

```sql
CREATE ROLE dafne_sales LOGIN PASSWORD '…';

-- The core and sales schemas (sales-api runs the core libs too).
GRANT USAGE ON SCHEMA core TO dafne_sales;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA core TO dafne_sales;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA core TO dafne_sales;
ALTER DEFAULT PRIVILEGES FOR ROLE dafne IN SCHEMA core
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO dafne_sales;
ALTER DEFAULT PRIVILEGES FOR ROLE dafne IN SCHEMA core
  GRANT USAGE ON SEQUENCES TO dafne_sales;
GRANT USAGE ON SCHEMA sales TO dafne_sales;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA sales TO dafne_sales;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA sales TO dafne_sales;
ALTER DEFAULT PRIVILEGES FOR ROLE dafne IN SCHEMA sales
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO dafne_sales;
ALTER DEFAULT PRIVILEGES FOR ROLE dafne IN SCHEMA sales
  GRANT USAGE ON SEQUENCES TO dafne_sales;

-- The users and groups they point to, and the groups' permissions for
-- the sales app, which its admins edit.
GRANT USAGE ON SCHEMA auth TO dafne_sales;
GRANT SELECT ON auth."user", auth.user_group, auth.user_group_member TO dafne_sales;
GRANT SELECT, INSERT, DELETE ON auth.user_group_permission TO dafne_sales;

-- The change log, written and read, never changed.
GRANT USAGE ON SCHEMA changelog TO dafne_sales;
GRANT SELECT, INSERT ON ALL TABLES IN SCHEMA changelog TO dafne_sales;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA changelog TO dafne_sales;
ALTER DEFAULT PRIVILEGES FOR ROLE dafne IN SCHEMA changelog
  GRANT SELECT, INSERT ON TABLES TO dafne_sales;
ALTER DEFAULT PRIVILEGES FOR ROLE dafne IN SCHEMA changelog
  GRANT USAGE ON SEQUENCES TO dafne_sales;

-- The tasks: sales-tasks runs them, sales-api (TasksClient) triggers them.
GRANT USAGE ON SCHEMA tasks TO dafne_sales;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA tasks TO dafne_sales;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA tasks TO dafne_sales;
ALTER DEFAULT PRIVILEGES FOR ROLE dafne IN SCHEMA tasks
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO dafne_sales;
ALTER DEFAULT PRIVILEGES FOR ROLE dafne IN SCHEMA tasks
  GRANT USAGE ON SEQUENCES TO dafne_sales;

-- The emails' log: EmailsClient (both) inserts and frees a key,
-- EmailsWorker (sales-tasks) records the outcome.
GRANT USAGE ON SCHEMA notifications TO dafne_sales;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA notifications TO dafne_sales;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA notifications TO dafne_sales;
ALTER DEFAULT PRIVILEGES FOR ROLE dafne IN SCHEMA notifications
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO dafne_sales;
ALTER DEFAULT PRIVILEGES FOR ROLE dafne IN SCHEMA notifications
  GRANT USAGE ON SEQUENCES TO dafne_sales;
```

## Its pages

| Page | What |
| ---- | ---- |
| [Quotations](sales-quotations.md) | Fields, statuses, sending, accepting, expiring, API |
| [Sales orders](sales-orders.md) | Fields, statuses, completing, API |
| [Invoices](sales-invoices.md) | Fields, partial invoices, statuses, API |
| [Sales data scope](sales-data-scope.md) | Which records sales reps see |
| [Sales pricing](sales-pricing.md) | The order type dimension, when quotations and orders are priced |
| [Sales documents](sales-documents.md) | The PDFs of quotations, orders and invoices |
| [Sales notifications](sales-notifications.md) | Its emails: events, templates, configuration |
| [Sales tasks](sales-tasks.md) | `apps/sales-tasks`: its tasks, configuration |
| [Sales assistant](sales-assistant.md) | The assistant's sales tools, the seeded agent, model eval |
