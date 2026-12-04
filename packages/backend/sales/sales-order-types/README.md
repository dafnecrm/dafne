# @dafne/backend-sales-order-types

The sales order types (area `sales`): `/sales-order-types`, a CRUD
resource with translated descriptions, whose ids are codes users pick
(409 when taken). Quotations (`@dafne/backend-quotations`) and sales
orders (`@dafne/backend-sales-orders`) point to it. The table is in
`@dafne/backend-database-sales` (`tables/sales-order-types.ts`, schema
`sales`).

```sh
pnpm nx test @dafne/backend-sales-order-types
```
