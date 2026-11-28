import { notFound } from "next/navigation";
import { BackendError } from "@dafne/frontend-api";
import { getInvoice } from "@dafne/frontend-invoices/server";
import { requireUser } from "@/lib/session";

/** The invoice for a page, or the 404 page if missing or deleted. */
export async function loadInvoice(id: string) {
  await requireUser();
  try {
    return await getInvoice(id);
  } catch (error) {
    if (error instanceof BackendError && error.status === 404) {
      notFound();
    }
    throw error;
  }
}
