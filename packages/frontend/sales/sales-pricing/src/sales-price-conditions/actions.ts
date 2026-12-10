"use server";

import { getTranslations } from "next-intl/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { BackendError, backendFetch } from "@dafne/frontend-api/server";
import {
  salesPriceConditionSchema,
  type SalesPriceConditionFormValues,
} from "./schema.ts";
import type { SalesPriceConditionDetail } from "./types.ts";

/*
 * Sales price condition mutations shared by the apps. The backend checks the session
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
    return { error: t("salesPriceConditions.notFound"), status: error.status };
  }
  return {
    error: error.message || t("common.errors.generic"),
    status: error.status,
    messageKey: error.body.messageKey,
  };
}

/**
 * Creates a sales price condition (no `id`) or replaces one, then opens its page
 * (`<path>/<id>`, `path` being the app's sales price conditions list). Returns an
 * error message when it fails.
 */
export async function saveSalesPriceCondition(
  id: SalesPriceConditionDetail["id"] | null,
  values: SalesPriceConditionFormValues,
  path: string,
): Promise<ActionError> {
  // Any POST can call this: only redirect within the app.
  if (!/^\/[\w/-]*$/.test(path)) {
    throw new Error(`Invalid path: ${path}`);
  }
  const parsed = salesPriceConditionSchema.safeParse(values);
  if (!parsed.success) {
    return {
      error: (await getTranslations())("common.errors.invalid"),
      status: 400,
    };
  }

  let savedId: SalesPriceConditionDetail["id"];
  try {
    const res = await backendFetch(
      id
        ? `/sales-price-conditions/${encodeURIComponent(id)}`
        : "/sales-price-conditions",
      {
        method: id ? "PUT" : "POST",
        body: JSON.stringify(parsed.data),
      },
    );
    savedId = ((await res.json()) as SalesPriceConditionDetail).id;
  } catch (error) {
    return await actionError(error);
  }
  const href = `${path}/${encodeURIComponent(savedId)}`;
  // The browser keeps visited pages (the edit page among them) in its
  // cache: drop them, or editing again would show the sales price condition as it was.
  revalidatePath(href, "layout");
  // Outside the try: redirect works by throwing.
  redirect(href);
}

/**
 * Deletes a sales price condition (logically: the backend sets deletedAt). The caller
 * refreshes or leaves the page. Returns an error message when it fails.
 */
export async function deleteSalesPriceCondition(
  id: SalesPriceConditionDetail["id"],
): Promise<ActionError | null> {
  try {
    await backendFetch(`/sales-price-conditions/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    return null;
  } catch (error) {
    return await actionError(error);
  }
}
