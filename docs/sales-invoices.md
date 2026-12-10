# Invoices

An invoice bills a customer for (some of) the items of a
[sales order](sales-orders.md). Completing an order creates its invoice;
more can be made by hand, for the items not invoiced yet.

| Piece | What |
| ----- | ---- |
| `@dafne/backend-invoices` | `InvoicesController` (`/invoices`), `InvoicesService`, the state machine, its hook, the PDF source |
| `sales.invoice`, `sales.invoice_item` | The invoice and its items (`@dafne/backend-database-sales`) |
| `@dafne/contracts` (`invoices.ts`) | Bodies, queries, responses, `INVOICE_STATUSES` |
| `@dafne/frontend-invoices` | The pages (`/invoices` in `apps/sales-web`) |

## An invoice

| Field | What |
| ----- | ---- |
| `salesOrderId` | The order it bills (required) |
| `customerId` | The customer (one the user can see: [data scope](sales-data-scope.md)) |
| `paymentTermId` | The payment term, optional |
| `dueAt` | The due date |
| `notes` | Free text |
| `items` | Product, quantity and unit, position, and the net `price` (no list price nor discount) |

Its items keep the prices of the order's items they match (same position,
product, unit and quantity); the others are priced from their products.

**Partial invoices**: `GET /invoices/invoiced-positions?salesOrderId=` lists
the positions of the order's items that its invoices already hold
(deleted and cancelled invoices don't count); the form leaves them out,
and fills the due date from the customer's payment term.

## Statuses

```
draft ──▶ sent ──▶ paid
            └────▶ cancelled
```

| Transition | Then |
| ---------- | ---- |
| draft → sent | `SendInvoicePdfToCustomer`: emails the PDF to the customer ([Sales notifications](sales-notifications.md#sending-a-quotation-or-an-invoice)); `sentAt` |
| sent → paid | `paidAt` |
| sent → cancelled | `cancelledAt`; its positions can be invoiced again |

Paid and cancelled are final. There are no guards.

## The API

| Route | What |
| ----- | ---- |
| `GET /invoices`, `/:id` | List (filters `id`, `customerId`, `salesOrderId`, `status`, `notes`; sorted by `id`, `status`, `dueAt`, `notes`, `createdAt`, `updatedAt`) and detail |
| `GET /invoices/invoiced-positions?salesOrderId=` | The order's positions already invoiced |
| `GET /invoices/:id/changes` | Its [change log](changelog.md): status changes only |
| `POST /invoices` | Creates it, in draft (a `status` moves it on through the state machine) |
| `PUT /invoices/:id` | Replaces it (unchanged items keep their price) |
| `DELETE /invoices/:id` | Logical delete |
| `POST /invoices/:id/status` | Moves it to `status` |
| `POST /invoices/next-statuses` | The statuses a `status` can move to |
| `GET /documents/invoice/:id/pdf` | Its PDF ([Sales documents](sales-documents.md)) |

Unlike quotations and orders, the invoices' routes have no `@Can`: the
`Invoice.*` permissions are in the catalog, but any user of the sales app
can write invoices, and an invoice past draft can still be edited.
