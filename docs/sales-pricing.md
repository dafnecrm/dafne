# Sales pricing

The sales app prices the items of its quotations and sales orders with
the core [price conditions](pricing.md), plus a dimension of its own: the
sales order type.

| Piece | What |
| ----- | ---- |
| `@dafne/backend-sales-pricing` (table `sales.sales_price_condition`) | The sales dimension, `SalesOrderTypeDimension` (`PricingModule.forFeature`), and the sales conditions' resource (`/sales-price-conditions`, `SalesPriceConditionsService`) |
| `@dafne/backend-quotations`, `@dafne/backend-sales-orders` | Price their items with `pricer` and `priceItems` |
| `@dafne/frontend-sales-pricing` | The sales condition pages (`/sales-price-conditions` in `apps/sales-web`), `PriceConditionFields` with the type in its `scope` slot |

## The sales dimension

| Dimension | Matches |
| --------- | ------- |
| `salesOrderTypeId` | The quotation's or order's type |

A condition with a row in `sales.sales_price_condition` applies only to
quotations and orders; a `salesOrderTypeId` left out there means any type
(and adds nothing to the specificity). A document without a type, another
area's, never gets a sales condition. A condition with no sales row
applies to sales documents too.

`SalesPriceConditionsService` writes the core condition through
`PriceConditionsService` and the sales row in the same transaction.

## When items are priced

Quotations and orders pass `{ customerId, attributes: { salesOrderTypeId } }`
to `pricer`:

- **On creation** of a quotation or an order, on the day it is created.
- **When an item changes** (product, unit, quantity or position), or is
  added. The others keep their prices and discounts: saving a document
  again doesn't reprice it.
- **On demand**: "Save changes and update prices" on the edit page
  (`PUT …?reprice=true`) prices every item anew, today. Use it after
  conditions or product prices change. The button turns red when a
  product's price changed.

An order made from an accepted quotation keeps the quotation's prices and
discounts. An invoice keeps the order's net prices.
