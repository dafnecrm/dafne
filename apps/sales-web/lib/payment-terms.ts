import type * as contracts from "@dafne/contracts";
import type { Json } from "@dafne/contracts";
import { backendFetch } from "@dafne/frontend-api/server";
import type { ChangesPage } from "@dafne/frontend-changelog";
import type { TableFilters, TableSort } from "@dafne/frontend-data-table";
import { paymentTermsTable } from "./payment-terms-table";

/*
 * API types come from the backend's contracts (dates arrive as strings,
 * hence Json<...>), so they can't drift from what the backend returns.
 */
export type ListedPaymentTerm = Json<contracts.ListedPaymentTerm>;
export type PaymentTermsList = Json<contracts.PaymentTermsList>;
export type PaymentTermUser = Json<contracts.PaymentTermUser>;
export type PaymentTermDetail = Json<contracts.PaymentTermDetail>;

/**
 * Calls the backend's GET /payment-terms/:id. Throws a BackendError with
 * status 404 when the payment term doesn't exist or was deleted.
 */
export async function getPaymentTerm(id: string): Promise<PaymentTermDetail> {
  const res = await backendFetch(`/payment-terms/${encodeURIComponent(id)}`);
  return res.json();
}

/** Calls the backend's GET /payment-terms (deleted payment terms are left out). */
export async function listPaymentTerms({
  limit,
  offset,
  filters = {},
  sort = paymentTermsTable.defaultSort,
}: {
  limit: number;
  offset: number;
  filters?: TableFilters;
  sort?: TableSort;
}): Promise<PaymentTermsList> {
  const query = new URLSearchParams({
    limit: String(limit),
    offset: String(offset),
  });
  for (const [field, value] of Object.entries(filters)) {
    query.set(field, value);
  }
  query.set("sortBy", sort.id);
  query.set("sortDirection", sort.desc ? "desc" : "asc");
  const res = await backendFetch(`/payment-terms?${query}`);
  return res.json();
}

/**
 * Calls the backend's GET /payment-terms/:id/changes (newest first). Throws
 * a BackendError with status 404 when the payment term doesn't exist or was
 * deleted.
 */
export async function listPaymentTermChanges(
  id: PaymentTermDetail["id"],
  { limit, offset }: { limit: number; offset: number },
): Promise<ChangesPage> {
  const query = new URLSearchParams({
    limit: String(limit),
    offset: String(offset),
  });
  const res = await backendFetch(
    `/payment-terms/${encodeURIComponent(id)}/changes?${query}`,
  );
  return res.json();
}

/**
 * The payment terms a customer can be given, for the customer form's
 * select: the active ones, plus `keep` (the customer's own) even if not.
 */
export async function listPaymentTermOptions(
  keep?: string | null,
): Promise<{ id: string; description: string }[]> {
  const { items } = await listPaymentTerms({ limit: 100, offset: 0 });
  return items.filter((term) => term.active !== false || term.id === keep);
}
