import { backendFetch } from "@dafne/frontend-api/server";
import type { ChangesPage } from "@dafne/frontend-changelog";
import type { TableFilters, TableSort } from "@dafne/frontend-data-table";
import { INVOICES_DEFAULT_SORT } from "./invoices-table.ts";
import type { InvoiceDetail, InvoicesList } from "./types.ts";

/*
 * Reads from the backend, for server components (backendFetch forwards the
 * browser's cookies, so it only runs on the server).
 */

/**
 * Calls the backend's GET /invoices/:id. Throws a BackendError with
 * status 404 when the invoice doesn't exist or was deleted.
 */
export async function getInvoice(id: string): Promise<InvoiceDetail> {
  const res = await backendFetch(`/invoices/${encodeURIComponent(id)}`);
  return res.json();
}

/** Calls the backend's GET /invoices (deleted invoices are left out). */
export async function listInvoices({
  limit,
  offset,
  filters = {},
  sort = INVOICES_DEFAULT_SORT,
}: {
  limit: number;
  offset: number;
  filters?: TableFilters;
  sort?: TableSort;
}): Promise<InvoicesList> {
  const query = new URLSearchParams({
    limit: String(limit),
    offset: String(offset),
  });
  for (const [field, value] of Object.entries(filters)) {
    query.set(field, value);
  }
  query.set("sortBy", sort.id);
  query.set("sortDirection", sort.desc ? "desc" : "asc");
  const res = await backendFetch(`/invoices?${query}`);
  return res.json();
}

/**
 * Calls the backend's GET /invoices/:id/changes (newest first). Throws
 * a BackendError with status 404 when the invoice doesn't exist or was
 * deleted.
 */
export async function listInvoiceChanges(
  id: InvoiceDetail["id"],
  { limit, offset }: { limit: number; offset: number },
): Promise<ChangesPage> {
  const query = new URLSearchParams({
    limit: String(limit),
    offset: String(offset),
  });
  const res = await backendFetch(
    `/invoices/${encodeURIComponent(id)}/changes?${query}`,
  );
  return res.json();
}
