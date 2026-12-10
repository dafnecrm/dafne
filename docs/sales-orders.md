# Sales orders

A sales order is what a customer ordered: made by hand, or from an
accepted [quotation](sales-quotations.md). Once completed, it is
[invoiced](sales-invoices.md).

| Piece | What |
| ----- | ---- |
| `@dafne/backend-sales-orders` | `SalesOrdersController` (`/sales-orders`), `SalesOrdersService`, the state machine, its hooks, the PDF source; `./items`, what documents with items share (`draftOnlyHook`, `loggedItems`) |
| `sales.sales_order`, `sales.sales_order_item` | The order and its items (`@dafne/backend-database-sales`) |
| `@dafne/contracts` (`sales-orders.ts`) | Bodies, queries, responses, `SALES_ORDER_STATUSES`, the items' schema documents share |
| `@dafne/frontend-sales-orders` | The pages (`/sales-orders` in `apps/sales-web`) |

## A sales order

| Field | What |
| ----- | ---- |
| `customerId` | The customer (one the user can see: [data scope](sales-data-scope.md)) |
| `typeId` | The sales order type (`@dafne/backend-sales-order-types`), which also picks the [price conditions](sales-pricing.md) |
| `quotationId` | The quotation it was made from, if any (read only, unique) |
| `notes` | Free text |
| `items` | Product, quantity and unit, position; priced on save (list price, discount, condition, net price) |

The items are priced by the sales [pricing](sales-pricing.md#when-items-are-priced)
rules: on creation, when an item changes, or on demand
(`PUT /sales-orders/:id?reprice=true`). An order made from a quotation
keeps the quotation's prices. `POST /sales-orders/price-items` prices a
form's items without saving them (the forms of orders and quotations use
it).

## Statuses

```
draft ──▶ open ──▶ completed
  ▲        │ ├──▶ cancelled
  └────────┘ └──▶ rejected
```

| Transition | Guards | Then |
| ---------- | ------ | ---- |
| draft → open | at least one item; the customer has a shipping and a billing address | `openAt` |
| open → draft | — | back to editing |
| open → completed | — | `CreateInvoiceFromSalesOrder`: its invoice, in the same transaction; `completedAt` |
| open → cancelled, rejected | — | — |

Completed, cancelled and rejected are final. A guard that fails answers
403 with its message (`salesOrders.items.enterAtLeastOneItem`,
`salesOrders.customerId.noShippingAddress`, `…noBillingAddress`).

- **Only a draft can be edited** (`SalesOrderIsDraftHook`): past draft, a
  `PUT` may change only the notes (`salesOrders.status.mustBeDraft`).
- **Completing** creates the invoice in draft, with the order's customer
  and items **at the order's prices**, the customer's payment term, due
  after its days (today without one), created by the user who completed it.
- **Products in an order can't be deleted**: `ProductNotUsedHook`, a pre
  hook this lib adds to core's `products` resource
  (`CrudHooksModule.forFeature`), answers `products.used`.

## The API

| Route | Permission | What |
| ----- | ---------- | ---- |
| `GET /sales-orders`, `/:id` | — | List and detail |
| `GET /sales-orders/:id/items/:position` | — | One item |
| `GET /sales-orders/:id/changes` | — | Its [change log](changelog.md) |
| `POST /sales-orders` | `SalesOrder.create` | Creates it, in draft (a `status` moves it on through the state machine) |
| `PUT /sales-orders/:id[?reprice=true]` | `SalesOrder.update` | Replaces it |
| `DELETE /sales-orders/:id` | `SalesOrder.delete` | Logical delete |
| `POST /sales-orders/:id/status` | `SalesOrder.changeStatus` | Moves it to `status` |
| `POST /sales-orders/price-items` | — | Prices items without saving |
| `POST /sales-orders/next-statuses` | — | The statuses a `status` can move to |
| `GET /documents/salesOrder/:id/pdf` | — | Its PDF ([Sales documents](sales-documents.md)) |

The change log keeps `notes`, `customerId`, `typeId` and the items
(position, product, quantity, unit), plus every status change.
