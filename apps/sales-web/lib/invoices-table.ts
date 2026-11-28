import { defineInvoicesTable } from "@dafne/frontend-invoices";

/** This app's invoices table (@dafne/frontend-invoices), on /invoices. */
export const invoicesTable = defineInvoicesTable({
  path: "/invoices",
  customersPath: "/customers",
  salesOrdersPath: "/sales-orders",
});
