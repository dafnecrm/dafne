# Quotations

A quotation offers a customer some products at given prices, until a date
(`validUntil`). Once the customer accepts it, it becomes a
[sales order](sales-orders.md).

| Piece | What |
| ----- | ---- |
| `@dafne/backend-quotations` | `QuotationsController` (`/quotations`), `QuotationsService`, the state machine, its hooks, the PDF source, the expiry task (`./tasks`) |
| `sales.quotation`, `sales.quotation_item` | The quotation and its items (`@dafne/backend-database-sales`) |
| `@dafne/contracts` (`quotations.ts`) | Bodies, queries, responses, `QUOTATION_STATUSES` |
| `@dafne/frontend-quotations` | The pages (`/quotations` in `apps/sales-web`) |

## A quotation

| Field | What |
| ----- | ---- |
| `customerId` | The customer (one the user can see: [data scope](sales-data-scope.md)) |
| `typeId` | The sales order type, which also picks the [price conditions](sales-pricing.md) |
| `validUntil` | The last day of the offer |
| `assignedToId` | Who follows it, optional: a `backoffice` or `salesrep` user; a sales rep must be the customer's (`CheckQuotationAssignment`) |
| `notes` | Free text |
| `items` | Product, quantity and unit, position; priced on save (list price, discount, condition, net price) |

The items are priced by the sales [pricing](sales-pricing.md#when-items-are-priced)
rules: on creation, when an item changes, or on demand
(`PUT /quotations/:id?reprice=true`).

## Statuses

```
draft ──▶ sent ──▶ accepted
  ▲        │ ├──▶ rejected
  └────────┘ └──▶ expired
```

| Transition | Guards | Then |
| ---------- | ------ | ---- |
| draft → sent | at least one item; the customer has an address | `SendQuotationPdfToCustomer`: emails the PDF to the customer ([Sales notifications](sales-notifications.md#sending-a-quotation-or-an-invoice)); `sentAt` |
| sent → draft | — | back to editing |
| sent → accepted | at least one item | `CreateSalesOrderFromQuotation`: its sales order, in the same transaction; `acceptedAt` |
| sent → rejected | — | `rejectedAt` |
| sent → expired | — | by the `quotations.expiry` task, past `validUntil` |

Accepted, rejected and expired are final. A guard that fails answers 403
with its message (`quotations.items.enterAtLeastOneItem`,
`quotations.customerId.noAddress`); a hook that fails rolls the change back.

- **Only a draft can be edited** (`QuotationIsDraftHook`): past draft, a
  `PUT` may change only the notes (`quotations.status.mustBeDraft`).
- **Accepting** creates the order in draft, with the quotation's customer,
  type, notes and items **at the quotation's prices**, created by the
  user who accepted. `sales_order.quotation_id` is unique: one order per
  quotation.
- **Expiring**: `quotations.expiry` ([Sales tasks](sales-tasks.md#its-tasks),
  daily at 0:05) moves the sent quotations whose `validUntil` is past to
  expired, each through a state machine of its own with only that
  transition, so the change is logged with no actor. Drafts never expire.

## The API

| Route | Permission | What |
| ----- | ---------- | ---- |
| `GET /quotations`, `/:id` | — | List (filters `id`, `status`, `customerId`, `typeId`, `assignedToId`; sorted by `id`, `status`, `validUntil`, `createdAt`, `updatedAt`) and detail |
| `GET /quotations/:id/items/:position` | — | One item |
| `GET /quotations/:id/changes` | — | Its [change log](changelog.md) |
| `POST /quotations` | `Quotation.create` | Creates it, in draft (a `status` moves it on through the state machine) |
| `PUT /quotations/:id[?reprice=true]` | `Quotation.update` | Replaces it |
| `DELETE /quotations/:id` | `Quotation.delete` | Logical delete |
| `POST /quotations/:id/status` | `Quotation.changeStatus` | Moves it to `status` |
| `POST /quotations/next-statuses` | — | The statuses a `status` can move to |
| `GET /documents/quotation/:id/pdf` | — | Its PDF ([Sales documents](sales-documents.md)) |

The change log keeps `notes`, `customerId`, `typeId`, `validUntil` and the
items (position, product, quantity, unit), plus every status change.
