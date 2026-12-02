# @dafne/backend-database-sales

The **`sales`** schema (area `sales`): sales order types, quotations,
sales orders and invoices, with their items, in the Postgres database, with
[Drizzle](https://orm.drizzle.team).

## Contents

- `src/tables/*.ts`: the tables, declared in the schema
  (`salesSchema.table`, from `src/tables/sales.ts`).
- `src/core.ts` and `src/auth.ts`: re-export the core tables (`customer`,
  `product`…) and the users and groups (`auth.user`…) the sales tables
  point to. They're outside `tables/` on purpose: drizzle-kit writes every
  table its schema files export into this package's migrations.
- `src/schema.ts`: `schema` (the sales tables plus the core and auth
  ones), `relations` (the sales parts merged with `coreRelationParts`) and
  the types `Database`, `Transaction`, `Executor`.
- `src/labels.ts`: the sales order types' translations
  (`SALES_ORDER_TYPE_TRANSLATIONS`, `salesOrderTypeDescription`,
  `salesOrderTypeSummary`).
- `src/index.ts` re-exports `@dafne/backend-database-core` (its tables,
  labels, data scope), with this package's `schema`, `relations` and
  types: the sales libs import from here only.
- `migrations/`: the migrations of the sales schema (drizzle-kit, one
  folder per migration), from `init` (its tables and the default sales
  order type). The package declares its schema in `package.json`
  (`"dafne": { "schema": "sales" }`), so `@dafne/backend-migrator` finds
  them.

The connection is `DatabaseModule.forRoot({ relations })`
(`@dafne/backend-database`), called by the app with this package's
`relations`.

## Migrations

```sh
pnpm dafne db generate                 # from the table changes (drizzle.config.ts)
pnpm dafne db generate --custom --name backfill-x   # empty, SQL by hand
pnpm dafne db migrate                  # apply (every schema)
```

New tables come from the CLI (`pnpm dafne g backend-resource <name>`), which adds
them to `schema.ts`. A table every scenario needs goes to core instead
(`--area core`). See `docs/databases.md`.

## Tasks

```sh
pnpm nx test @dafne/backend-database-sales
pnpm nx lint @dafne/backend-database-sales
pnpm nx typecheck @dafne/backend-database-sales
```
