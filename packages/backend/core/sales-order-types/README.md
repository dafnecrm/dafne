# @dafne/backend-sales-order-types

The sales order types (area `core`): `/sales-order-types`, a CRUD
resource with translated descriptions, whose ids are codes users pick
(409 when taken). In core because every scenario's orders may have a
type; quotations and sales orders (`@dafne/backend-sales-orders`) point to
it. The table is in `@dafne/backend-database-core`
(`tables/sales-order-types.ts`).

```sh
pnpm nx test @dafne/backend-sales-order-types
```
