"use server";

import { getTranslations } from "next-intl/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { BackendError, backendFetch } from "@dafne/frontend-api/server";
import { salesOrderSchema, type SalesOrderFormValues } from "./schema.ts";
import { getSalesOrder, getSalesOrderItem, listSalesOrderChanges, listSalesOrders } from "./server.ts";
import type { ChangesPage } from "@dafne/frontend-changelog";
import type { ListedSalesOrder, SalesOrderDetail, SalesOrdersList } from "./types.ts";
import {
  SALES_ORDER_STATUSES,
  priceItemsBodySchema,
  type Json,
  type PricedDocumentItem,
  type ListedQuotation,
  type QuotationDetail,
  type QuotationStatus,
  type QuotationsList,
  type SalesOrderItem,
  type SalesOrderStatus,
} from "@dafne/contracts";

/*
 * Sales order mutations shared by the apps. The backend checks the session (forwarded by
 * backendFetch) on every call, since these can be invoked by any POST.
 */

export interface ActionError {
  error: string;
  /** The backend's HTTP status, when it answered with an error. */
  status?: number;
  /** The contract key of the backend's message (see setServerError). */
  messageKey?: string;
}

/** The error to show; the backend's own message is already translated. */
async function actionError(error: unknown): Promise<ActionError> {
  if (!(error instanceof BackendError)) {
    throw error;
  }
  const t = await getTranslations();
  if (error.status === 401) {
    return { error: t("common.errors.sessionExpired"), status: error.status };
  }
  if (error.status === 404) {
    return { error: t("salesOrders.notFound"), status: error.status };
  }
  return {
    error: error.message || t("common.errors.generic"),
    status: error.status,
    messageKey: error.body.messageKey
  };
}

/**
 * Creates a sales order (no `id`) or replaces one, then opens its page
 * (`<path>/<id>`, `path` being the app's sales orders list). `reprice`
 * (replacing only) prices every item anew from its product's price, instead
 * of keeping the price of unchanged items. Returns an error message when it
 * fails.
 */
export async function saveSalesOrder(
  id: number | null,
  values: SalesOrderFormValues,
  path: string,
  options?: { reprice?: boolean }
): Promise<ActionError> {
  // Any POST can call this: only redirect within the app.
  if (!/^\/[\w/-]*$/.test(path)) {
    throw new Error(`Invalid path: ${path}`);
  }
  const parsed = salesOrderSchema.safeParse(values);
  if (!parsed.success) {
    return { error: (await getTranslations())("common.errors.invalid"), status: 400 };
  }

  let savedId: number;
  try {
    const res = await backendFetch(
      id
        ? // Any POST can call this: only a real true reprices.
          `/sales-orders/${encodeURIComponent(id)}${options?.reprice === true ? "?reprice=true" : ""}`
        : "/sales-orders",
      {
        method: id ? "PUT" : "POST",
        body: JSON.stringify(parsed.data)
      }
    );
    savedId = ((await res.json()) as SalesOrderDetail).id;
  } catch (error) {
    return await actionError(error);
  }
  const href = `${path}/${encodeURIComponent(savedId)}`;
  // The browser keeps visited pages (the edit page among them) in its
  // cache: drop them, or editing again would show the order as it was.
  revalidatePath(href, "layout");
  // Outside the try: redirect works by throwing.
  redirect(href);
}

/**
 * Deletes a sales order (logically: the backend sets deletedAt). The
 * caller refreshes or leaves the page. Returns an error message when it fails.
 */
export async function deleteSalesOrder(id: number): Promise<ActionError | null> {
  try {
    await backendFetch(`/sales-orders/${encodeURIComponent(id)}`, {
      method: "DELETE"
    });
    return null;
  } catch (error) {
    return await actionError(error);
  }
}

/** A sales order as a picker shows it: enough to name it. */
export type SalesOrderOption = Pick<ListedSalesOrder, "id" | "type" | "customer">;

/**
 * The sales orders whose id is equal to `id` (all when blank), sorted by
 * id: the first `limit`, for a picker that searches as the user types
 * (CustomerSelect). Server actions, since backendFetch only runs on the
 * server.
 */
export async function searchSalesOrders({
  search = "",
  customerId,
  invoiceable = false,
  status,
  limit = 20
}: {
  search: string;
  customerId?: string | null;
  /** Only the orders an invoice can still be made from (an item no invoice holds). */
  invoiceable?: boolean;
  /** Only the orders in this status. */
  status?: SalesOrderStatus;
  limit?: number;
}): Promise<SalesOrderOption[]> {
  const query = search.trim();
  const list = await listSalesOrders({
    // The backend allows up to 100.
    limit: Math.min(Math.max(limit, 1), 100),
    offset: 0,
    filters: {
      id: query,
      customerId: customerId ?? "",
      ...(invoiceable && { invoiceable: "true" }),
      ...(status && { status }),
    }
  });
  return list.items.map(({ id, type, customer }) => ({ id, type, customer }));
}

/**
 * The sales order with this `id`, for a picker that already has a value
 * (e.g. editing an order); null when it doesn't exist or was deleted.
 */
export async function getSalesOrderOption(id: string): Promise<SalesOrderOption | null> {
  try {
    const { type, customer } = await getSalesOrder(id);
    return { id: Number(id), type, customer };
  } catch (error) {
    if (error instanceof BackendError && error.status === 404) {
      return null;
    }
    throw error;
  }
}

/**
 * A sales order with its items, for a client component (e.g. the invoice
 * form, picking the items to invoice). Null when it doesn't exist or was
 * deleted.
 */
export async function fetchSalesOrder(id: string): Promise<SalesOrderDetail | null> {
  try {
    return await getSalesOrder(id);
  } catch (error) {
    if (error instanceof BackendError && error.status === 404) {
      return null;
    }
    throw error;
  }
}

/**
 * The item at `position` of a sales order, for the item sheet (a client
 * component: backendFetch only runs on the server). Null when it doesn't
 * exist or its order was deleted.
 */
export async function fetchSalesOrderItem(salesOrderId: number, position: number): Promise<SalesOrderItem | null> {
  try {
    return await getSalesOrderItem(salesOrderId, position);
  } catch (error) {
    if (error instanceof BackendError && error.status === 404) {
      return null;
    }
    throw error;
  }
}

/**
 * A page of a sales order's change log, for its history sheet (a client
 * component: backendFetch only runs on the server).
 */
export async function getSalesOrderChanges(
  id: number,
  query: { limit: number; offset: number }
): Promise<ChangesPage | ActionError> {
  try {
    return await listSalesOrderChanges(id, query);
  } catch (error) {
    return await actionError(error);
  }
}

/**
 * A customer's sales orders, newest first (the default sort), for the
 * section on their page (a client component: backendFetch only runs on the
 * server).
 */
export async function getCustomerSalesOrders(
  customerId: number,
  query: { limit: number; offset: number }
): Promise<SalesOrdersList | ActionError> {
  try {
    return await listSalesOrders({
      ...query,
      filters: { customerId: String(customerId) }
    });
  } catch (error) {
    return await actionError(error);
  }
}

/**
 * Moves a sales order to `status` (POST /sales-orders/:id/status). The caller
 * refreshes or leaves the page. Returns an error message when it fails.
 */
export async function changeSalesOrderStatus(
  id: SalesOrderDetail["id"],
  status: SalesOrderStatus,
): Promise<SalesOrderDetail | ActionError> {
  // Any POST can call this: only a known status (the backend checks it too).
  if (!(SALES_ORDER_STATUSES as readonly string[]).includes(status)) {
    return { error: (await getTranslations())("common.errors.invalid"), status: 400 };
  }
  try {
    const res = await backendFetch(`/sales-orders/${encodeURIComponent(id)}/status`, {
      method: "POST",
      body: JSON.stringify({ status }),
    });
    return (await res.json()) as SalesOrderDetail;
  } catch (error) {
    return await actionError(error);
  }
}

/*
 * The quotation picker's reads. They live here, not in
 * @dafne/frontend-quotations, since that package depends on this one: the
 * sales order form picks the quotation an order comes from.
 */

/** A quotation as a picker shows it: enough to name it. */
export type QuotationOption = Pick<Json<ListedQuotation>, "id" | "type" | "customer">;

/**
 * The quotations whose id is equal to `search` (all when blank), in the
 * list's default order: the first `limit`, for a picker that searches as
 * the user types (QuotationSelect).
 */
export async function searchQuotations({
  search = "",
  customerId,
  status,
  limit = 20,
}: {
  search: string;
  customerId?: string | null;
  /** Only the quotations in this status. */
  status?: QuotationStatus;
  limit?: number;
}): Promise<QuotationOption[]> {
  const query = new URLSearchParams({
    // The backend allows up to 100.
    limit: String(Math.min(Math.max(limit, 1), 100)),
    offset: "0",
    id: search.trim(),
    customerId: customerId ?? "",
    ...(status && { status }),
  });
  const res = await backendFetch(`/quotations?${query}`);
  const list = (await res.json()) as Json<QuotationsList>;
  return list.items.map(({ id, type, customer }) => ({ id, type, customer }));
}

/**
 * The quotation with this `id`, for a picker that already has a value;
 * null when it doesn't exist or was deleted.
 */
export async function getQuotationOption(id: string): Promise<QuotationOption | null> {
  try {
    const res = await backendFetch(`/quotations/${encodeURIComponent(id)}`);
    const { type, customer } = (await res.json()) as Json<QuotationDetail>;
    return { id: Number(id), type, customer };
  } catch (error) {
    if (error instanceof BackendError && error.status === 404) {
      return null;
    }
    throw error;
  }
}

/**
 * Prices a form's items as saving them would (POST /sales-orders/price-items):
 * list price, discount and net price, for a document of `customerId` and
 * `typeId` ("" when not chosen yet). Null when it fails (e.g. a unit the
 * product isn't sold in): the form then shows the list prices.
 */
export async function priceDocumentItems(body: {
  customerId: string;
  typeId: string;
  items: { productId: number; quantity: number; uomId: string; position: number }[];
}): Promise<PricedDocumentItem[] | null> {
  const parsed = priceItemsBodySchema.safeParse(body);
  if (!parsed.success) {
    return null;
  }
  try {
    const res = await backendFetch("/sales-orders/price-items", {
      method: "POST",
      body: JSON.stringify(parsed.data),
    });
    return (await res.json()) as PricedDocumentItem[];
  } catch {
    return null;
  }
}
