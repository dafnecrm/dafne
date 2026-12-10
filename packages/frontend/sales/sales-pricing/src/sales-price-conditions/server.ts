import { backendFetch } from "@dafne/frontend-api/server";
import type { TableFilters, TableSort } from "@dafne/frontend-data-table";
import { SALES_PRICE_CONDITIONS_DEFAULT_SORT } from "./sales-price-conditions-table.ts";
import type {
  SalesPriceConditionDetail,
  SalesPriceConditionsList,
} from "./types.ts";

/*
 * Reads from the backend, for server components (backendFetch forwards the
 * browser's cookies, so it only runs on the server).
 */

/**
 * Calls the backend's GET /sales-price-conditions/:id. Throws a BackendError with
 * status 404 when the sales price condition doesn't exist or was deleted.
 */
export async function getSalesPriceCondition(
  id: string,
): Promise<SalesPriceConditionDetail> {
  const res = await backendFetch(
    `/sales-price-conditions/${encodeURIComponent(id)}`,
  );
  return res.json();
}

/** Calls the backend's GET /sales-price-conditions (deleted sales price conditions are left out). */
export async function listSalesPriceConditions({
  limit,
  offset,
  filters = {},
  sort = SALES_PRICE_CONDITIONS_DEFAULT_SORT,
}: {
  limit: number;
  offset: number;
  filters?: TableFilters;
  sort?: TableSort;
}): Promise<SalesPriceConditionsList> {
  const query = new URLSearchParams({
    limit: String(limit),
    offset: String(offset),
  });
  for (const [field, value] of Object.entries(filters)) {
    query.set(field, value);
  }
  query.set("sortBy", sort.id);
  query.set("sortDirection", sort.desc ? "desc" : "asc");
  const res = await backendFetch(`/sales-price-conditions?${query}`);
  return res.json();
}
