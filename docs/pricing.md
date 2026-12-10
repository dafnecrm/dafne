# Pricing (price conditions)

An item of a document (a quotation, an order…) has a **list price**: its
product's price × its quantity in the product's base unit. **Price
conditions** give it a discount. The item keeps three values:

- its list price (`listPrice`);
- the discount, in percent (`discountPercent`);
- the condition that gave the discount (`priceConditionId`).

Its `price` is the net price: the list price less the discount.

This page describes the pricing every area shares, in core. Each app adds
the dimensions of its own area and decides when its documents are priced:
see its page ([Sales pricing](sales-pricing.md)).

| Piece | What |
| ----- | ---- |
| `@dafne/backend-pricing` (core, table `core.price_condition`) | The conditions and their core dimensions; `PricingService`, which prices items; `PricingDimension` and `PricingModule.forFeature`, for an area's dimensions |
| `priceItems` (`@dafne/backend-products`) | Prices a document's items with a pricer, keeping the prices of those that didn't change |
| `@dafne/frontend-pricing` | The condition pages and `PriceConditionFields`, the fields every area's form shares |

## A condition

A condition sets a discount (more than 0%, up to 100%) and a **priority**.
It can also set any of the following core dimensions; one it leaves out
matches anything:

| Dimension | Matches |
| --------- | ------- |
| `validFrom`, `validTo` | The pricing day is between them (both included) |
| `customerId` | The document's customer |
| `productId` | The item's product |
| `uomKind` | The kind of the product's base unit (`weight`, `count`…) |
| `minQuantity` + `minQuantityUomId` | The item's quantity, in that unit, is **greater than** `minQuantity` (10 kg is not over 10 kg) |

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
with a row in an area's table applies only to that area's documents, and
only where that row's fields match (the area's `PricingDimension` decides).

## Pricing a document's items

An area's service gets a pricer for the document, on the pricing day,
and passes it to `priceItems`:

```ts
const pricer = await this.pricing.pricer({ customerId, attributes }, tx);
const rows = await priceItems(this.products, tx, items, previous, pricer);
```

`attributes` carries the area's values, which its dimensions read.
`previous` are the items as saved: an item whose product, unit, quantity
and position didn't change keeps its price and discount, so saving a
document again doesn't reprice it. Pass none (`[]`) to price every item
anew.

## Adding an area's dimensions

1. Give the area a table keyed by the core condition
   (`condition_id` → `core.price_condition`), with its own columns.
2. Give it a resource whose service writes the core condition through
   `PriceConditionsService` (`create | update | delete` with `{ tx }`)
   and its own row in the same transaction.
3. Implement `PricingDimension.evaluate(ids, attributes, db)`. It drops
   the candidates whose fields don't match the document's `attributes`,
   and gives a specificity to those that do. Register it with
   `PricingModule.forFeature(MyDimension)`.
4. Have the area's documents price their items with
   `pricingService.pricer({ customerId, attributes }, tx)`, passed to
   `priceItems`.
5. In the frontend, render `PriceConditionFields` with the area's fields
   in its `scope` slot.

[Sales pricing](sales-pricing.md) is the example to follow.
