import type {
  InvoiceSortField,
  InvoiceStatus,
  InvoiceFilterField,
} from "@dafne/contracts";
import {
  defineDataTable,
  type DataTableConfig,
} from "@dafne/frontend-data-table";
import { type InvoicesMessageKey } from "./messages/index.ts";

/** Labels (message keys) of the status values. */
export const INVOICE_STATUS_OPTIONS = [
  { value: "draft", label: "invoices.status.draft" },
  { value: "sent", label: "invoices.status.sent" },
  { value: "paid", label: "invoices.status.paid" },
  { value: "cancelled", label: "invoices.status.cancelled" },
] satisfies { value: InvoiceStatus; label: InvoicesMessageKey }[];

/** Sort of the list without `?sort=`. */
export const INVOICES_DEFAULT_SORT = { id: "id", desc: true };

/**
 * A invoices table's config: its path is always set (detail links use it),
 * as are the customers' and sales orders' (the rows link to them).
 */
export type InvoicesTableConfig = DataTableConfig & {
  path: string;
  customersPath: string;
  salesOrdersPath: string;
};

export interface InvoicesTableOptions {
  /** Path of the app's invoices list page, e.g. "/invoices". */
  path: string;
  /** Path of the app's customers list page, e.g. "/customers". */
  customersPath: string;
  /** Path of the app's sales orders list page, e.g. "/sales-orders". */
  salesOrdersPath: string;
}

/**
 * The invoices table: plain data with no server-only imports, so the
 * server page (reads the URL) and the client table (builds links) share
 * it. Each app calls it once at module scope with its own list path. Sort
 * and filter fields are checked against the backend's contract (type-only
 * import: keeps Zod out of the list page's bundle); every filter matches
 * text the field contains, and they combine with AND.
 */
export function defineInvoicesTable({
  path,
  customersPath,
  salesOrdersPath,
}: InvoicesTableOptions): InvoicesTableConfig {
  const config = defineDataTable({
    path,
    // The backend allows up to 100.
    pageSizes: [10, 20, 50],
    sortable: [
      "id",
      "status",
      "dueAt",
      "notes",
      "createdAt",
      "updatedAt",
    ] satisfies InvoiceSortField[],
    defaultSort: INVOICES_DEFAULT_SORT,
    // { field: "…" satisfies InvoiceFilterField, label: "…" satisfies InvoicesMessageKey }, added with the fields.
    filters: [
      {
        field: "id" satisfies InvoiceFilterField,
        label: "invoices.fields.id" satisfies InvoicesMessageKey,
      },
      {
        field: "customerId" satisfies InvoiceFilterField,
        label: "invoices.fields.customerId" satisfies InvoicesMessageKey,
      },
      {
        field: "salesOrderId" satisfies InvoiceFilterField,
        label: "invoices.fields.salesOrderId" satisfies InvoicesMessageKey,
      },
      {
        field: "status" satisfies InvoiceFilterField,
        label: "invoices.fields.status" satisfies InvoicesMessageKey,
        options: INVOICE_STATUS_OPTIONS,
      },
      {
        field: "notes" satisfies InvoiceFilterField,
        label: "invoices.fields.notes" satisfies InvoicesMessageKey,
      },
    ],
  });
  return { ...config, path, customersPath, salesOrdersPath };
}
