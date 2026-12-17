import { defineSalesOrdersTable } from "@dafne/frontend-sales-orders";

/*
 * This app's configuration of @dafne/frontend-sales-orders: its tables (path,
 * links) and the fields it hides, one of each per resource, added by
 * `dafne g frontend-resource`. A hidden field, e.g.
 * `hiddenFields<CustomerDetail>(["assignedToId"])`, is left out of the
 * table, the detail and the form (<HiddenFields>).
 */

/** This app's sales orders table (@dafne/frontend-sales-orders), on /sales-orders. */
export const salesOrdersTable = defineSalesOrdersTable({
  path: "/sales-orders",
  customersPath: "/customers",
  quotationsPath: "/quotations"
});
