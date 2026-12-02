# Roadmap

🚧 Planned work, not yet implemented 🚧

## CLI: sharing tables through the `core` schema

The `core` schema and its package (`@dafne/backend-database-core`) exist,
and `dafne g backend-resource --area core` creates a table there; but
nothing moves an existing table from an app's schema to `core` (the
customers and products moved by hand, `20261202144054_move-tables-to-core`).
When a second app needs a table of another app (e.g. `reporting` reading
`invoice` from `sales`), the CLI should handle it, both when the app is
created and later, when a feature is added to it:

1. **`move-to-core` generator** (e.g. `dafne db share customer`), callable at
   any time:
   - moves the table's Drizzle definition into the core package;
   - writes a migration with `ALTER TABLE <app>.<table> SET SCHEMA core`
     (no data copy);
   - updates imports and foreign keys in the app that owned it;
   - updates the `package.json` dependencies of the lib and the app, and
     moves the lib to `packages/backend/core`.
2. **Questions in `g backend-app` / `g backend-lib`**: which features to use and, for each
   table in another app's schema, whether to move it to core or read it
   through that app's API. Choosing core runs the generator above.
