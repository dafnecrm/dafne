# @dafne/backend-database

The database connection, for every schema (area `platform`). No tables:
those are in the schema packages (`@dafne/backend-database-core`,
`-sales`, `-auth`…).

- `DatabaseModule.forRoot({ relations })` (global): connects to
  `DATABASE_URL` (the app's role, on the `dafne` database) with
  node-postgres, through `@nestjs/drizzle`. Called **once, by the app**,
  with the relations of its scenario's schema package; the libs inject it
  (`@InjectDrizzle() private readonly db: Database`, typed by their
  package) and never import the module. It doesn't migrate: the migrator
  does.
- `DatabaseOf<relations>`, `TransactionOf<relations>`: the types each
  schema package builds its `Database` and `Transaction` with;
  `AnyDatabase`, `AnyTransaction`, `AnyExecutor` for the platform libs
  that work on any schema (CRUD hooks, state machines, change log).
- `mergeRelations`: merges relation parts, so a table can add relations to
  another's (and a scenario to core's).
- `localized.ts`: the helpers of translated labels (`translatedText`,
  `translationJoin`, `matchesInAnyLanguage`, `collated`…), see
  `docs/databases.md`.

```sh
pnpm nx test @dafne/backend-database
pnpm nx typecheck @dafne/backend-database
```
