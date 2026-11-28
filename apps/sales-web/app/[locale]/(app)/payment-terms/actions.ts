"use server";

import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { BackendError, backendFetch } from "@dafne/frontend-api/server";
import type { PaymentTermDetail } from "@/lib/payment-terms";
import { listPaymentTermChanges } from "@/lib/payment-terms";
import type { ChangesPage } from "@dafne/frontend-changelog";
import { paymentTermSchema, type PaymentTermFormValues } from "./schema";

/*
 * Payment term mutations. The backend checks the session (forwarded by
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
 * Creates a payment term (no `id`) or replaces one, then opens its page.
 * Returns an error message when it fails.
 */
export async function savePaymentTerm(
  id: PaymentTermDetail["id"] | null,
  values: PaymentTermFormValues,
): Promise<ActionError> {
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
  redirect(`/payment-terms/${encodeURIComponent(savedId)}`);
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
