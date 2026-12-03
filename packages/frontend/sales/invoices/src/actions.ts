"use server";

import { getTranslations } from "next-intl/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { BackendError, backendFetch } from "@dafne/frontend-api/server";
import { invoiceSchema, type InvoiceFormValues } from "./schema.ts";
import type { InvoiceDetail } from "./types.ts";
import { listInvoiceChanges } from "./server.ts";
import type { ChangesPage } from "@dafne/frontend-changelog";
import { getCustomer } from "@dafne/frontend-customers/server";
import { INVOICE_STATUSES, type InvoiceStatus, type PaymentTermDetail } from "@dafne/contracts";

/*
 * Invoice mutations shared by the apps. The backend checks the session
 * (forwarded by backendFetch) on every call, since these can be invoked by
 * any POST.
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
    return { error: t("invoices.notFound"), status: error.status };
  }
  return {
    error: error.message || t("common.errors.generic"),
    status: error.status,
    messageKey: error.body.messageKey,
  };
}

/**
 * Creates an invoice (no `id`) or replaces one, then opens its page
 * (`<path>/<id>`, `path` being the app's invoices list). Returns an
 * error message when it fails.
 */
export async function saveInvoice(
  id: InvoiceDetail["id"] | null,
  values: InvoiceFormValues,
  path: string,
): Promise<ActionError> {
  // Any POST can call this: only redirect within the app.
  if (!/^\/[\w/-]*$/.test(path)) {
    throw new Error(`Invalid path: ${path}`);
  }
  const parsed = invoiceSchema.safeParse(values);
  if (!parsed.success) {
    return {
      error: (await getTranslations())("common.errors.invalid"),
      status: 400,
    };
  }

  let savedId: InvoiceDetail["id"];
  try {
    const res = await backendFetch(
      id ? `/invoices/${encodeURIComponent(id)}` : "/invoices",
      {
        method: id ? "PUT" : "POST",
        body: JSON.stringify(parsed.data),
      },
    );
    savedId = ((await res.json()) as InvoiceDetail).id;
  } catch (error) {
    return await actionError(error);
  }
  const href = `${path}/${encodeURIComponent(savedId)}`;
  // The browser keeps visited pages (the edit page among them) in its
  // cache: drop them, or editing again would show the invoice as it was.
  revalidatePath(href, "layout");
  // Outside the try: redirect works by throwing.
  redirect(href);
}

/**
 * Deletes an invoice (logically: the backend sets deletedAt). The caller
 * refreshes or leaves the page. Returns an error message when it fails.
 */
export async function deleteInvoice(
  id: InvoiceDetail["id"],
): Promise<ActionError | null> {
  try {
    await backendFetch(`/invoices/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    return null;
  } catch (error) {
    return await actionError(error);
  }
}

/**
 * A page of the invoice's change log, for its history sheet (a client
 * component: backendFetch only runs on the server).
 */
export async function getInvoiceChanges(
  id: InvoiceDetail["id"],
  query: { limit: number; offset: number },
): Promise<ChangesPage | ActionError> {
  try {
    return await listInvoiceChanges(id, query);
  } catch (error) {
    return await actionError(error);
  }
}

/**
 * The id of the customer's payment term, for the form; null when the
 * customer has none or no longer exists.
 */
export async function getCustomerPaymentTermId(
  customerId: string,
): Promise<string | null> {
  try {
    const { paymentTermId } = await getCustomer(customerId);
    return paymentTermId ?? null;
  } catch (error) {
    if (error instanceof BackendError && error.status === 404) {
      return null;
    }
    throw error;
  }
}

/**
 * The positions of a sales order's items that its invoices already hold
 * (deleted and cancelled ones don't count), for the form to leave them out.
 */
export async function getInvoicedPositions(salesOrderId: string): Promise<number[]> {
  const res = await backendFetch(
    `/invoices/invoiced-positions?${new URLSearchParams({ salesOrderId })}`,
  );
  return res.json();
}

/**
 * The payment term with this id, for the form's due date; null when it
 * doesn't exist or was deleted.
 */
export async function getPaymentTerm(
  paymentTermId: string,
): Promise<PaymentTermDetail | null> {
  try {
    const res = await backendFetch(
      `/payment-terms/${encodeURIComponent(paymentTermId)}`,
    );
    return (await res.json()) as PaymentTermDetail;
  } catch (error) {
    if (error instanceof BackendError && error.status === 404) {
      return null;
    }
    throw error;
  }
}

/**
 * Moves an invoice to `status` (POST /invoices/:id/status). The caller
 * refreshes or leaves the page. Returns an error message when it fails.
 */
export async function changeInvoiceStatus(
  id: InvoiceDetail["id"],
  status: InvoiceStatus,
): Promise<InvoiceDetail | ActionError> {
  // Any POST can call this: only a known status (the backend checks it too).
  if (!(INVOICE_STATUSES as readonly string[]).includes(status)) {
    return { error: (await getTranslations())("common.errors.invalid"), status: 400 };
  }
  try {
    const res = await backendFetch(`/invoices/${encodeURIComponent(id)}/status`, {
      method: "POST",
      body: JSON.stringify({ status }),
    });
    return (await res.json()) as InvoiceDetail;
  } catch (error) {
    return await actionError(error);
  }
}