import { defineInvoicesTable } from "@dafne/frontend-invoices";

/*
 * This app's configuration of @dafne/frontend-invoices: its tables (path,
 * links) and the fields it hides, one of each per resource, added by
 * `dafne g frontend-resource`. A hidden field, e.g.
 * `hiddenFields<CustomerDetail>(["assignedToId"])`, is left out of the
 * table, the detail and the form (<HiddenFields>).
 */

/** This app's invoices table (@dafne/frontend-invoices), on /invoices. */
export const invoicesTable = defineInvoicesTable({
  path: "/invoices",
  customersPath: "/customers",
  salesOrdersPath: "/sales-orders",
});
