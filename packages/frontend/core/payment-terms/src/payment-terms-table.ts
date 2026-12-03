import type {
  PaymentTermFilterField,
  PaymentTermSortField,
} from "@dafne/contracts";
import {
  defineDataTable,
  type DataTableConfig,
} from "@dafne/frontend-data-table";
import type { PaymentTermsMessageKey } from "./messages/index.ts";

/** Sort of the list without `?sort=`. */
export const PAYMENT_TERMS_DEFAULT_SORT = { id: "id", desc: true };

/** A payment terms table's config: its path is always set (detail links use it). */
export type PaymentTermsTableConfig = DataTableConfig & { path: string };

export interface PaymentTermsTableOptions {
  /** Path of the app's payment terms list page, e.g. "/payment-terms". */
  path: string;
}

/**
 * The payment terms table: plain data with no server-only imports, so the
 * server page (reads the URL) and the client table (builds links) share
 * it. Each app calls it once at module scope with its own list path. Sort
 * and filter fields are checked against the backend's contract (type-only
 * import: keeps Zod out of the list page's bundle); every filter matches
 * text the field contains, and they combine with AND.
 */
export function definePaymentTermsTable({
  path,
}: PaymentTermsTableOptions): PaymentTermsTableConfig {
  const config = defineDataTable({
    path,
    // The backend allows up to 100.
    pageSizes: [10, 20, 50],
    sortable: [
      "id",
      "description",
      "days",
      "active",
      "createdAt",
      "updatedAt",
    ] satisfies PaymentTermSortField[],
    defaultSort: PAYMENT_TERMS_DEFAULT_SORT,
    // { field: "…" satisfies PaymentTermFilterField, label: "…" satisfies PaymentTermsMessageKey }, added with the fields.
    filters: [
      {
        field: "id" satisfies PaymentTermFilterField,
        label: "paymentTerms.fields.id" satisfies PaymentTermsMessageKey,
      },
      {
        field: "description" satisfies PaymentTermFilterField,
        label: "paymentTerms.fields.description" satisfies PaymentTermsMessageKey,
      },
      {
        field: "active" satisfies PaymentTermFilterField,
        label: "paymentTerms.fields.active" satisfies PaymentTermsMessageKey,
        options: [
          { value: "true", label: "common.yes" },
          { value: "false", label: "common.no" },
        ],
      },
    ],
  });
  return { ...config, path };
}
