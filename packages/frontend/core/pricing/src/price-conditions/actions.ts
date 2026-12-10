"use server";

import { getTranslations } from "next-intl/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { BackendError, backendFetch } from "@dafne/frontend-api/server";
import {
  priceConditionSchema,
  type PriceConditionFormValues,
} from "./schema.ts";
import type { PriceConditionDetail } from "./types.ts";
import { listPriceConditionChanges } from "./server.ts";
import type { ChangesPage } from "@dafne/frontend-changelog";

/*
 * Price condition mutations shared by the apps. The backend checks the session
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
    return { error: t("priceConditions.notFound"), status: error.status };
  }
  return {
    error: error.message || t("common.errors.generic"),
    status: error.status,
    messageKey: error.body.messageKey,
  };
}

/**
 * Creates a price condition (no `id`) or replaces one, then opens its page
 * (`<path>/<id>`, `path` being the app's price conditions list). Returns an
 * error message when it fails.
 */
export async function savePriceCondition(
  id: PriceConditionDetail["id"] | null,
  values: PriceConditionFormValues,
  path: string,
): Promise<ActionError> {
  // Any POST can call this: only redirect within the app.
  if (!/^\/[\w/-]*$/.test(path)) {
    throw new Error(`Invalid path: ${path}`);
  }
  const parsed = priceConditionSchema.safeParse(values);
  if (!parsed.success) {
    return {
      error: (await getTranslations())("common.errors.invalid"),
      status: 400,
    };
  }

  let savedId: PriceConditionDetail["id"];
  try {
    const res = await backendFetch(
      id ? `/price-conditions/${encodeURIComponent(id)}` : "/price-conditions",
      {
        method: id ? "PUT" : "POST",
        body: JSON.stringify(parsed.data),
      },
    );
    savedId = ((await res.json()) as PriceConditionDetail).id;
  } catch (error) {
    return await actionError(error);
  }
  const href = `${path}/${encodeURIComponent(savedId)}`;
  // The browser keeps visited pages (the edit page among them) in its
  // cache: drop them, or editing again would show the price condition as it was.
  revalidatePath(href, "layout");
  // Outside the try: redirect works by throwing.
  redirect(href);
}

/**
 * Deletes a price condition (logically: the backend sets deletedAt). The caller
 * refreshes or leaves the page. Returns an error message when it fails.
 */
export async function deletePriceCondition(
  id: PriceConditionDetail["id"],
): Promise<ActionError | null> {
  try {
    await backendFetch(`/price-conditions/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    return null;
  } catch (error) {
    return await actionError(error);
  }
}

/**
 * A page of the price condition's change log, for its history sheet (a client
 * component: backendFetch only runs on the server).
 */
export async function getPriceConditionChanges(
  id: PriceConditionDetail["id"],
  query: { limit: number; offset: number },
): Promise<ChangesPage | ActionError> {
  try {
    return await listPriceConditionChanges(id, query);
  } catch (error) {
    return await actionError(error);
  }
}
