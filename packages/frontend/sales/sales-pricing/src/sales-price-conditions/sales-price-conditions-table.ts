import type {
  SalesPriceConditionSortField,
  SalesPriceConditionFilterField,
} from "@dafne/contracts";
import {
  defineDataTable,
  type DataTableConfig,
} from "@dafne/frontend-data-table";
import { type SalesPriceConditionsMessageKey } from "./messages/index.ts";
import {
  PRICE_CONDITION_UOM_KIND_OPTIONS,
} from "@dafne/frontend-pricing/price-conditions/price-conditions-table";
import type { PriceConditionsMessageKey } from "@dafne/frontend-pricing/price-conditions/messages";

/** Sort of the list without `?sort=`: the highest priority, the one that wins, first. */
export const SALES_PRICE_CONDITIONS_DEFAULT_SORT = { id: "priority", desc: true };

/** A sales price conditions table's config: its path is always set (detail links use it). */
export type SalesPriceConditionsTableConfig = DataTableConfig & {
  path: string;
};

export interface SalesPriceConditionsTableOptions {
  /** Path of the app's sales price conditions list page, e.g. "/sales-price-conditions". */
  path: string;
}

/**
 * The sales price conditions table: plain data with no server-only imports, so the
 * server page (reads the URL) and the client table (builds links) share
 * it. Each app calls it once at module scope with its own list path. Sort
 * and filter fields are checked against the backend's contract (type-only
 * import: keeps Zod out of the list page's bundle); every filter matches
 * text the field contains, and they combine with AND.
 */
export function defineSalesPriceConditionsTable({
  path,
}: SalesPriceConditionsTableOptions): SalesPriceConditionsTableConfig {
  const config = defineDataTable({
    path,
    // The backend allows up to 100.
    pageSizes: [10, 20, 50],
    sortable: [
      "id",
      "name",
      "priority",
      "discountPercent",
      "salesOrderTypeId",
      "validFrom",
      "validTo",
      "active",
      "uomKind",
      "minQuantity",
      "createdAt",
      "updatedAt",
    ] satisfies SalesPriceConditionSortField[],
    defaultSort: SALES_PRICE_CONDITIONS_DEFAULT_SORT,
    filters: [
      {
        field: "name" satisfies SalesPriceConditionFilterField,
        label: "priceConditions.fields.name" satisfies PriceConditionsMessageKey,
      },
      {
        field: "salesOrderTypeId" satisfies SalesPriceConditionFilterField,
        label:
          "salesPriceConditions.fields.salesOrderTypeId" satisfies SalesPriceConditionsMessageKey,
      },
      {
        field: "active" satisfies SalesPriceConditionFilterField,
        label: "priceConditions.fields.active" satisfies PriceConditionsMessageKey,
        options: [
          { value: "true", label: "common.yes" },
          { value: "false", label: "common.no" },
        ],
      },
      {
        field: "customerId" satisfies SalesPriceConditionFilterField,
        label: "priceConditions.fields.customerId" satisfies PriceConditionsMessageKey,
      },
      {
        field: "productId" satisfies SalesPriceConditionFilterField,
        label: "priceConditions.fields.productId" satisfies PriceConditionsMessageKey,
      },
      {
        field: "uomKind" satisfies SalesPriceConditionFilterField,
        label: "priceConditions.fields.uomKind" satisfies PriceConditionsMessageKey,
        options: PRICE_CONDITION_UOM_KIND_OPTIONS,
      },
    ],
  });
  return { ...config, path };
}
