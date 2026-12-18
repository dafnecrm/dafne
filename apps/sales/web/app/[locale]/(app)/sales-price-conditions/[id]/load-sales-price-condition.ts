import { notFound } from "next/navigation";
import { BackendError } from "@dafne/frontend-api";
import { getSalesPriceCondition } from "@dafne/frontend-sales-pricing/sales-price-conditions/server";
import { requireUser } from "@/lib/session";

/** The sales price condition for a page, or the 404 page if missing or deleted. */
export async function loadSalesPriceCondition(id: string) {
  await requireUser();
  try {
    return await getSalesPriceCondition(id);
  } catch (error) {
    if (error instanceof BackendError && error.status === 404) {
      notFound();
    }
    throw error;
  }
}
