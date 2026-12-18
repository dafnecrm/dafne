# @dafne/frontend-data-table

Server-side data tables. TypeScript sources compiled by Next. Relative
imports end in `.ts`.

- `.`: config and URL state (`defineDataTable`, `getTableParams`,
  `TableParams`…), plain data used by server pages and client tables.
- `./table`: the `DataTable` component, `DataTableFilters`,
  `createDataTableColumnHelper`.
- A filter needing a richer picker (e.g. `CustomerSelect`) gets it from
  the client table, `<DataTable filterControls={{ field: Control }}>`,
  never from the config: the config is plain data the server page passes
  to the client, and components can't cross that boundary.
- Each resource's config stays in the app: `apps/sales/web/lib/<lib>.ts`
  for a lib's resources (`customersTable` in `lib/customers.ts`, the
  assistant's three tables in `lib/assistant.ts`),
  `lib/<resource>-table.ts` with the columns for one of the app's own. Labels are the app's message keys.
- Fields an app hides (e.g. hr-web the customers' sales rep): the app
  defines them in its `lib/<lib>.ts` and passes them to the
  config, `hidden`. `defineDataTable` drops their filters and sorts (the
  URL's too); `DataTable` their columns, by column id or `meta.field` (a
  column whose id isn't the field, as `assignedTo` for `assignedToId`), and
  also those of a `<HiddenFields>` around it
  (`@dafne/frontend-ui/components/hidden-fields`, which the detail and
  the form read).
- Below a 42rem container (`@container` / `@2xl:`), rows are cards: each
  column's `meta.mobile` (`title | subtitle | aside | field | hidden`,
  default `field`) places it. Both layouts render and CSS picks one, so
  don't switch them with `useIsMobile` (the server can't know the width).
