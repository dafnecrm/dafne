import type {
  PriceConditionSortField,
  PriceConditionUomKind,
  PriceConditionFilterField,
} from "@dafne/contracts";
import {
  defineDataTable,
  type DataTableConfig,
} from "@dafne/frontend-data-table";
import { type PriceConditionsMessageKey } from "./messages/index.ts";

/** Labels (message keys) of the uom kind values. */
export const PRICE_CONDITION_UOM_KIND_OPTIONS = [
  { value: "weight", label: "priceConditions.uomKind.weight" },
  { value: "volume", label: "priceConditions.uomKind.volume" },
  { value: "length", label: "priceConditions.uomKind.length" },
  { value: "area", label: "priceConditions.uomKind.area" },
  { value: "count", label: "priceConditions.uomKind.count" },
  { value: "time", label: "priceConditions.uomKind.time" },
] satisfies {
  value: PriceConditionUomKind;
  label: PriceConditionsMessageKey;
}[];

/** Sort of the list without `?sort=`: the highest priority, the one that wins, first. */
export const PRICE_CONDITIONS_DEFAULT_SORT = { id: "priority", desc: true };

/** A price conditions table's config: its path is always set (detail links use it). */
export type PriceConditionsTableConfig = DataTableConfig & { path: string };

export interface PriceConditionsTableOptions {
  /** Path of the app's price conditions list page, e.g. "/price-conditions". */
  path: string;
}

/**
 * The price conditions table: plain data with no server-only imports, so the
 * server page (reads the URL) and the client table (builds links) share
 * it. Each app calls it once at module scope with its own list path. Sort
 * and filter fields are checked against the backend's contract (type-only
 * import: keeps Zod out of the list page's bundle); every filter matches
 * text the field contains, and they combine with AND.
 */
export function definePriceConditionsTable({
  path,
}: PriceConditionsTableOptions): PriceConditionsTableConfig {
  const config = defineDataTable({
    path,
    // The backend allows up to 100.
    pageSizes: [10, 20, 50],
    sortable: [
      "id",
      "name",
      "priority",
      "discountPercent",
      "validFrom",
      "validTo",
      "active",
      "uomKind",
      "minQuantity",
      "createdAt",
      "updatedAt",
    ] satisfies PriceConditionSortField[],
    defaultSort: PRICE_CONDITIONS_DEFAULT_SORT,
    // { field: "…" satisfies PriceConditionFilterField, label: "…" satisfies PriceConditionsMessageKey }, added with the fields.
    filters: [
      {
        field: "id" satisfies PriceConditionFilterField,
        label: "priceConditions.fields.id" satisfies PriceConditionsMessageKey,
      },
      {
        field: "name" satisfies PriceConditionFilterField,
        label:
          "priceConditions.fields.name" satisfies PriceConditionsMessageKey,
      },
      {
        field: "active" satisfies PriceConditionFilterField,
        label:
          "priceConditions.fields.active" satisfies PriceConditionsMessageKey,
        options: [
          { value: "true", label: "common.yes" },
          { value: "false", label: "common.no" },
        ],
      },
      {
        field: "customerId" satisfies PriceConditionFilterField,
        label:
          "priceConditions.fields.customerId" satisfies PriceConditionsMessageKey,
      },
      {
        field: "productId" satisfies PriceConditionFilterField,
        label:
          "priceConditions.fields.productId" satisfies PriceConditionsMessageKey,
      },
      {
        field: "uomKind" satisfies PriceConditionFilterField,
        label:
          "priceConditions.fields.uomKind" satisfies PriceConditionsMessageKey,
        options: PRICE_CONDITION_UOM_KIND_OPTIONS,
      },
      {
        field: "minQuantityUomId" satisfies PriceConditionFilterField,
        label:
          "priceConditions.fields.minQuantityUomId" satisfies PriceConditionsMessageKey,
      },
    ],
  });
  return { ...config, path };
}
