import { backendFetch } from "@dafne/frontend-api/server";
import type { TableFilters, TableSort } from "@dafne/frontend-data-table";
import { EMAIL_TEMPLATES_DEFAULT_SORT } from "./email-templates-table.ts";
import type { EmailTemplateDetail, EmailTemplatesList } from "./types.ts";

/*
 * Reads from the backend, for server components (backendFetch forwards the
 * browser's cookies, so it only runs on the server).
 */

/**
 * Calls the backend's GET /email-templates/:id. Throws a BackendError with
 * status 404 when the email template doesn't exist or was deleted.
 */
export async function getEmailTemplate(
  id: string,
): Promise<EmailTemplateDetail> {
  const res = await backendFetch(`/email-templates/${encodeURIComponent(id)}`);
  return res.json();
}

/** Calls the backend's GET /email-templates (deleted email templates are left out). */
export async function listEmailTemplates({
  limit,
  offset,
  filters = {},
  sort = EMAIL_TEMPLATES_DEFAULT_SORT,
}: {
  limit: number;
  offset: number;
  filters?: TableFilters;
  sort?: TableSort;
}): Promise<EmailTemplatesList> {
  const query = new URLSearchParams({
    limit: String(limit),
    offset: String(offset),
  });
  for (const [field, value] of Object.entries(filters)) {
    query.set(field, value);
  }
  query.set("sortBy", sort.id);
  query.set("sortDirection", sort.desc ? "desc" : "asc");
  const res = await backendFetch(`/email-templates?${query}`);
  return res.json();
}
