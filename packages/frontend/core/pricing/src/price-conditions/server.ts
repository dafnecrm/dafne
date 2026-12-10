import { backendFetch } from "@dafne/frontend-api/server";
import type { ChangesPage } from "@dafne/frontend-changelog";
import type { TableFilters, TableSort } from "@dafne/frontend-data-table";
import { PRICE_CONDITIONS_DEFAULT_SORT } from "./price-conditions-table.ts";
import type { PriceConditionDetail, PriceConditionsList } from "./types.ts";

/*
 * Reads from the backend, for server components (backendFetch forwards the
 * browser's cookies, so it only runs on the server).
 */

/**
 * Calls the backend's GET /price-conditions/:id. Throws a BackendError with
 * status 404 when the price condition doesn't exist or was deleted.
 */
export async function getPriceCondition(
  id: string,
): Promise<PriceConditionDetail> {
  const res = await backendFetch(`/price-conditions/${encodeURIComponent(id)}`);
  return res.json();
}

/** Calls the backend's GET /price-conditions (deleted price conditions are left out). */
export async function listPriceConditions({
  limit,
  offset,
  filters = {},
  sort = PRICE_CONDITIONS_DEFAULT_SORT,
}: {
  limit: number;
  offset: number;
  filters?: TableFilters;
  sort?: TableSort;
}): Promise<PriceConditionsList> {
  const query = new URLSearchParams({
    limit: String(limit),
    offset: String(offset),
  });
  for (const [field, value] of Object.entries(filters)) {
    query.set(field, value);
  }
  query.set("sortBy", sort.id);
  query.set("sortDirection", sort.desc ? "desc" : "asc");
  const res = await backendFetch(`/price-conditions?${query}`);
  return res.json();
}

/**
 * Calls the backend's GET /price-conditions/:id/changes (newest first). Throws
 * a BackendError with status 404 when the price condition doesn't exist or was
 * deleted.
 */
export async function listPriceConditionChanges(
  id: PriceConditionDetail["id"],
  { limit, offset }: { limit: number; offset: number },
): Promise<ChangesPage> {
  const query = new URLSearchParams({
    limit: String(limit),
    offset: String(offset),
  });
  const res = await backendFetch(
    `/price-conditions/${encodeURIComponent(id)}/changes?${query}`,
  );
  return res.json();
}
