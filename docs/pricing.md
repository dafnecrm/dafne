# Pricing (price conditions)

An item of a quotation or a sales order has a **list price**: its product's
price × its quantity in the product's base unit. **Price conditions** give
it a discount. The item keeps three values:

- its list price (`listPrice`);
- the discount, in percent (`discountPercent`);
- the condition that gave the discount (`priceConditionId`).

Its `price` is the net price: the list price less the discount.

Pricing is split by area, like the rest of the code
([Project boundaries](boundaries.md)):

| Lib | Table | What it adds |
| --- | ----- | ------------ |
| `@dafne/backend-pricing` (core) | `core.price_condition` | The conditions and their core dimensions; `PricingService`, which prices items |
| `@dafne/backend-sales-pricing` (sales) | `sales.sales_price_condition` | The sales dimensions (the sales order type), as a `PricingDimension` |

On the frontend, `@dafne/frontend-pricing` holds the condition pages and
`PriceConditionFields`, the fields every area's form shares.
`@dafne/frontend-sales-pricing` holds the sales condition pages.

## A condition

A condition sets a discount (more than 0%, up to 100%) and a **priority**.
It can also set any of the following; one it leaves out matches anything:

| Dimension | Matches |
| --------- | ------- |
| `validFrom`, `validTo` | The pricing day is between them (both included) |
| `customerId` | The document's customer |
| `productId` | The item's product |
| `uomKind` | The kind of the product's base unit (`weight`, `count`…) |
| `minQuantity` + `minQuantityUomId` | The item's quantity, in that unit, is **greater than** `minQuantity` (10 kg is not over 10 kg) |
| `salesOrderTypeId` (sales) | The quotation's or order's type |

The quantity is converted from the product's base unit with the unit
conversions, as for the units a product is sold in. If the base unit
doesn't convert to the condition's unit, the condition doesn't match.
The condition's unit sets its `uomKind` when that is left out. The
backend refuses a unit, or a product, of another kind.

Inactive and deleted conditions never apply.

## Which condition applies

**One condition per item: the best one that matches.** The best is the
one with:

1. the highest `priority`;
2. then the most dimensions set, an area's included (the most specific);
3. then the biggest discount;
4. then the lowest id (the oldest).

Discounts never add up. For tiers, give the higher tier the higher
priority. For example, with 5% over 10 kg at priority 10 and 15% over
20 kg at priority 20:

- 25 kg gets 15%;
- 12 kg gets 5%;
- 10 kg gets nothing.

A condition with only `core.price_condition` applies in every area. One
with a row in an area's table, `sales.sales_price_condition`, applies only
to that area's documents, and only where its fields match. A
`salesOrderTypeId` left out there means any type.

## When items are priced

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

## Adding an area's dimensions

1. Give the area a table keyed by the core condition
   (`condition_id` → `core.price_condition`), with its own columns.
2. Give it a resource whose service writes the core condition through
   `PriceConditionsService` (`create | update | delete` with `{ tx }`)
   and its own row in the same transaction. See
   `SalesPriceConditionsService`.
3. Implement `PricingDimension.evaluate(ids, attributes, db)`. It drops
   the candidates whose fields don't match the document's `attributes`,
   and gives a specificity to those that do. Register it with
   `PricingModule.forFeature(MyDimension)`.
4. Have the area's documents price their items with
   `pricingService.pricer({ customerId, attributes }, tx)`, passed to
   `priceItems`. `attributes` carries the area's values, e.g.
   `{ salesOrderTypeId }`.
5. In the frontend, render `PriceConditionFields` with the area's fields
   in its `scope` slot.
