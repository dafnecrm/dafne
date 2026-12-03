"use server";

import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { BackendError, backendFetch } from "@dafne/frontend-api/server";
import type { ChangesPage } from "@dafne/frontend-changelog";
import { paymentTermSchema, type PaymentTermFormValues } from "./schema.ts";
import {
  getPaymentTerm,
  listPaymentTermChanges,
  listPaymentTerms,
} from "./server.ts";
import type { PaymentTermDetail, PaymentTermOption } from "./types.ts";

/*
 * Payment term mutations shared by the apps. The backend checks the session (forwarded by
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
    return { error: t("paymentTerms.notFound"), status: error.status };
  }
  return {
    error: error.message || t("common.errors.generic"),
    status: error.status,
    messageKey: error.body.messageKey,
  };
}

/**
 * Creates a payment term (no `id`) or replaces one, then opens its page
 * (`<path>/<id>`, `path` being the app's payment terms list). Returns an
 * error message when it fails.
 */
export async function savePaymentTerm(
  id: PaymentTermDetail["id"] | null,
  values: PaymentTermFormValues,
  path: string,
): Promise<ActionError> {
  // Any POST can call this: only redirect within the app.
  if (!/^\/[\w/-]*$/.test(path)) {
    throw new Error(`Invalid path: ${path}`);
  }
  const parsed = paymentTermSchema.safeParse(values);
  if (!parsed.success) {
    return {
      error: (await getTranslations())("common.errors.invalid"),
      status: 400,
    };
  }

  let savedId: PaymentTermDetail["id"];
  try {
    const res = await backendFetch(
      id ? `/payment-terms/${encodeURIComponent(id)}` : "/payment-terms",
      {
        method: id ? "PUT" : "POST",
        body: JSON.stringify(parsed.data),
      },
    );
    savedId = ((await res.json()) as PaymentTermDetail).id;
  } catch (error) {
    return await actionError(error);
  }
  // Outside the try: redirect works by throwing.
  redirect(`${path}/${encodeURIComponent(savedId)}`);
}

/**
 * Deletes a payment term (logically: the backend sets deletedAt). The
 * caller refreshes or leaves the page. Returns an error message when it fails.
 */
export async function deletePaymentTerm(
  id: PaymentTermDetail["id"],
): Promise<ActionError | null> {
  try {
    await backendFetch(`/payment-terms/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    return null;
  } catch (error) {
    return await actionError(error);
  }
}

/**
 * A page of the payment term's change log, for its history sheet (a client
 * component: backendFetch only runs on the server).
 */
export async function getPaymentTermChanges(
  id: PaymentTermDetail["id"],
  query: { limit: number; offset: number },
): Promise<ChangesPage | ActionError> {
  try {
    return await listPaymentTermChanges(id, query);
  } catch (error) {
    return await actionError(error);
  }
}

/**
 * The active payment terms whose description contains `search` (all when
 * blank), sorted by description: the first `limit`, for a picker that
 * searches as the user types (PaymentTermSelect). Server actions, since
 * backendFetch only runs on the server.
 */
export async function searchPaymentTerms({
  search = "",
  limit = 20,
}: {
  search: string;
  limit?: number;
}): Promise<PaymentTermOption[]> {
  const query = search.trim();
  const list = await listPaymentTerms({
    // The backend allows up to 100.
    limit: Math.min(Math.max(limit, 1), 100),
    offset: 0,
    filters: { active: "true", ...(query ? { description: query } : {}) },
    sort: { id: "description", desc: false },
  });
  return list.items.map(({ id, description }) => ({ id, description }));
}

/**
 * The payment term with this `id`, for a picker that already has a value
 * (e.g. editing an invoice), even if no longer active; null when it
 * doesn't exist or was deleted.
 */
export async function getPaymentTermOption(
  id: string,
): Promise<PaymentTermOption | null> {
  try {
    const { description } = await getPaymentTerm(id);
    return { id, description };
  } catch (error) {
    if (error instanceof BackendError && error.status === 404) {
      return null;
    }
    throw error;
  }
}
