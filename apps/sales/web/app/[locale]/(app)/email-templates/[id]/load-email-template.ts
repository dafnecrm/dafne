import { notFound } from "next/navigation";
import { BackendError } from "@dafne/frontend-api";
import { getEmailTemplate } from "@dafne/frontend-notifications/email-templates/server";
import { requireUser } from "@/lib/session";

/** The email template for a page, or the 404 page if missing or deleted. */
export async function loadEmailTemplate(id: string) {
  await requireUser();
  try {
    return await getEmailTemplate(id);
  } catch (error) {
    if (error instanceof BackendError && error.status === 404) {
      notFound();
    }
    throw error;
  }
}
