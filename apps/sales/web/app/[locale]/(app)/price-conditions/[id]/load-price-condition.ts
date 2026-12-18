import { notFound } from "next/navigation";
import { BackendError } from "@dafne/frontend-api";
import { getPriceCondition } from "@dafne/frontend-pricing/price-conditions/server";
import { requireUser } from "@/lib/session";

/** The price condition for a page, or the 404 page if missing or deleted. */
export async function loadPriceCondition(id: string) {
  await requireUser();
  try {
    return await getPriceCondition(id);
  } catch (error) {
    if (error instanceof BackendError && error.status === 404) {
      notFound();
    }
    throw error;
  }
}
