import { defineSalesOrderTypesTable } from "@dafne/frontend-sales-order-types";

/*
 * This app's configuration of @dafne/frontend-sales-order-types: its tables (path,
 * links) and the fields it hides, one of each per resource, added by
 * `dafne g frontend-resource`. A hidden field, e.g.
 * `hiddenFields<CustomerDetail>(["assignedToId"])`, is left out of the
 * table, the detail and the form (<HiddenFields>).
 */

/** This app's sales order types table (@dafne/frontend-sales-order-types), on /sales-order-types. */
export const salesOrderTypesTable = defineSalesOrderTypesTable({
  path: "/admin/sales-order-types",
});
