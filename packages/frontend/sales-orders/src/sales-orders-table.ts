import type {
  SalesOrderFilterField,
  SalesOrderSortField,
  SalesOrderStatus,
} from "@dafne/contracts";
import {
  defineDataTable,
  type DataTableConfig,
} from "@dafne/frontend-data-table";
import type { SalesOrdersMessageKey } from "./messages/index.ts";

/** Labels (message keys) of the status values. */
export const SALES_ORDER_STATUS_OPTIONS = [
  { value: "draft", label: "salesOrders.status.draft" },
  { value: "open", label: "salesOrders.status.open" },
  { value: "completed", label: "salesOrders.status.completed" },
  { value: "cancelled", label: "salesOrders.status.cancelled" },
  { value: "rejected", label: "salesOrders.status.rejected" },
] satisfies { value: SalesOrderStatus; label: SalesOrdersMessageKey }[];

/** Sort of the list without `?sort=`. */
export const SALES_ORDERS_DEFAULT_SORT = { id: "id", desc: true };

/** A sales orders table's config: its path is always set (detail links use it). */
export type SalesOrdersTableConfig = DataTableConfig & {
  path: string;
  customersPath: string;
};

export interface SalesOrdersTableOptions {
  /** Path of the app's sales orders list page, e.g. "/sales-orders". */
  path: string;
  customersPath: string;
}

/**
 * The sales orders table: plain data with no server-only imports, so the
 * server page (reads the URL) and the client table (builds links) share
 * it. Each app calls it once at module scope with its own list path. Sort
 * and filter fields are checked against the backend's contract (type-only
 * import: keeps Zod out of the list page's bundle); every filter matches
 * text the field contains, and they combine with AND.
 */
export function defineSalesOrdersTable({
  path,
  customersPath,
}: SalesOrdersTableOptions): SalesOrdersTableConfig {
  const config = defineDataTable({
    path,
    // The backend allows up to 100.
    pageSizes: [10, 20, 50],
    sortable: [
      "id",
      "status",
      "completedAt",
      "createdAt",
      "updatedAt",
    ] satisfies SalesOrderSortField[],
    defaultSort: SALES_ORDERS_DEFAULT_SORT,
    filters: [
      {
        field: "id" satisfies SalesOrderFilterField,
        label: "salesOrders.fields.id" satisfies SalesOrdersMessageKey,
      },
      {
        field: "customerId" satisfies SalesOrderFilterField,
        label: "salesOrders.fields.customer" satisfies SalesOrdersMessageKey,
      },
      {
        field: "typeId" satisfies SalesOrderFilterField,
        label: "salesOrders.fields.type" satisfies SalesOrdersMessageKey,
      },
      {
        field: "status" satisfies SalesOrderFilterField,
        label: "salesOrders.fields.status" satisfies SalesOrdersMessageKey,
        options: SALES_ORDER_STATUS_OPTIONS,
      },
    ],
  });
  return { ...config, path, customersPath };
}
