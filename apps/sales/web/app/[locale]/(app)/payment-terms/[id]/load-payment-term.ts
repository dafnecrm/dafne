import { notFound } from "next/navigation";
import { BackendError } from "@dafne/frontend-api";
import { getPaymentTerm } from "@dafne/frontend-payment-terms/server";
import { requireUser } from "@/lib/session";

/** The payment term for a page, or the 404 page if missing or deleted. */
export async function loadPaymentTerm(id: string) {
  await requireUser();
  try {
    return await getPaymentTerm(id);
  } catch (error) {
    if (error instanceof BackendError && error.status === 404) {
      notFound();
    }
    throw error;
  }
}
