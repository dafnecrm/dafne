# @dafne/backend-database-core

The **`core`** schema (area `core`): the data every scenario shares, with
[Drizzle](https://orm.drizzle.team). Customers and their addresses,
products, units of measure and their conversions, countries, payment
terms, sales order types, document templates, activities, and the AI
assistant's providers, models, agents and chats. Written only by the core
feature libs (`@dafne/backend-customers`…); the scenarios' tables point to
them.

## Contents

- `src/tables/*.ts`: the tables, declared in the schema
  (`coreSchema.table`, from `src/tables/core.ts`).
- `src/auth.ts`: re-exports the users and groups (`auth.user`…) the core
  tables point to, outside `tables/` (drizzle-kit writes every table its
  schema files export into this package's migrations).
- `src/schema.ts`: `schema` (the core and auth tables), `coreRelationParts`
  (the relations of the core tables, which a scenario's package merges
  with its own), `relations` and the types `Database`, `Transaction`,
  `Executor`.
- `src/scope.ts`: the data scope's conditions (`visibleCustomer`,
  `visibleViaCustomer`, `visibleActivity`), `src/labels.ts` the
  translations of each translated table; the generic label helpers are
  re-exported from `@dafne/backend-database`.
- `migrations/`: the migrations of the core schema, from `init` (its
  tables and seed data: countries, units and their conversions, the
  default sales order type, the assistant's providers, models and agent).

## Migrations

```sh
pnpm dafne db generate @dafne/backend-database-core --name x
pnpm dafne db migrate                  # apply (every schema)
```

New tables come from the CLI (`pnpm dafne g backend-resource <name>
--area core`). See `docs/databases.md`.

## Tasks

```sh
pnpm nx test @dafne/backend-database-core
pnpm nx typecheck @dafne/backend-database-core
```
