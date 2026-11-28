import type {
  PaymentTermSortField,
  PaymentTermFilterField,
} from "@dafne/contracts";
import { defineDataTable } from "@dafne/frontend-data-table";

/**
 * The payment terms table: plain data with no server-only imports (unlike
 * lib/payment-terms.ts), so it's shared by the server page (reads the URL)
 * and the client table (builds links). Sort and filter fields are checked
 * against the backend's contract (type-only import: keeps Zod out of the
 * list page's bundle); every filter matches text the field contains, and
 * they combine with AND.
 */
export const paymentTermsTable = defineDataTable({
  path: "/payment-terms",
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
  defaultSort: { id: "id", desc: true },
  // { field: "…" satisfies PaymentTermFilterField, label: "…" }, added with the fields.
  filters: [
    {
      field: "id" satisfies PaymentTermFilterField,
      label: "paymentTerms.fields.id",
    },
    {
      field: "description" satisfies PaymentTermFilterField,
      label: "paymentTerms.fields.description",
    },
    {
      field: "active" satisfies PaymentTermFilterField,
      label: "paymentTerms.fields.active",
      options: [
        { value: "true", label: "common.yes" },
        { value: "false", label: "common.no" },
      ],
    },
  ],
});
