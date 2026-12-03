import {
  LANGUAGES,
  type EmailTemplateSortField,
  type EmailTemplateEvent,
  type EmailTemplateFilterField,
  type Language,
} from "@dafne/contracts";
import {
  defineDataTable,
  type DataTableConfig,
} from "@dafne/frontend-data-table";
import { type EmailTemplatesMessageKey } from "./messages/index.ts";

/** Labels (message keys) of the event values. */
export const EMAIL_TEMPLATE_EVENT_OPTIONS = [
  { value: "quotation.sent", label: "emailTemplates.event.quotation.sent" },
  { value: "invoice.sent", label: "emailTemplates.event.invoice.sent" },
  {
    value: "activity.reminder",
    label: "emailTemplates.event.activity.reminder",
  },
] satisfies { value: EmailTemplateEvent; label: EmailTemplatesMessageKey }[];

/** Labels (message keys) of the languages. */
export const EMAIL_TEMPLATE_LANGUAGE_OPTIONS = LANGUAGES.map((language) => ({
  value: language,
  label: `emailTemplates.languages.${language}` as const,
})) satisfies { value: Language; label: EmailTemplatesMessageKey }[];

/** Sort of the list without `?sort=`. */
export const EMAIL_TEMPLATES_DEFAULT_SORT = { id: "id", desc: true };

/** An email templates table's config: its path is always set (detail links use it). */
export type EmailTemplatesTableConfig = DataTableConfig & { path: string };

export interface EmailTemplatesTableOptions {
  /** Path of the app's email templates list page, e.g. "/email-templates". */
  path: string;
}

/**
 * The email templates table: plain data with no server-only imports, so the
 * server page (reads the URL) and the client table (builds links) share
 * it. Each app calls it once at module scope with its own list path. Sort
 * and filter fields are checked against the backend's contract (type-only
 * import: keeps Zod out of the list page's bundle); every filter matches
 * text the field contains, and they combine with AND.
 */
export function defineEmailTemplatesTable({
  path,
}: EmailTemplatesTableOptions): EmailTemplatesTableConfig {
  const config = defineDataTable({
    path,
    // The backend allows up to 100.
    pageSizes: [10, 20, 50],
    sortable: [
      "id",
      "event",
      "language",
      "resendTemplateId",
      "description",
      "createdAt",
      "updatedAt",
    ] satisfies EmailTemplateSortField[],
    defaultSort: EMAIL_TEMPLATES_DEFAULT_SORT,
    // { field: "…" satisfies EmailTemplateFilterField, label: "…" satisfies EmailTemplatesMessageKey }, added with the fields.
    filters: [
      {
        field: "id" satisfies EmailTemplateFilterField,
        label: "emailTemplates.fields.id" satisfies EmailTemplatesMessageKey,
      },
      {
        field: "event" satisfies EmailTemplateFilterField,
        label: "emailTemplates.fields.event" satisfies EmailTemplatesMessageKey,
        options: EMAIL_TEMPLATE_EVENT_OPTIONS,
      },
      {
        field: "language" satisfies EmailTemplateFilterField,
        label:
          "emailTemplates.fields.language" satisfies EmailTemplatesMessageKey,
        options: EMAIL_TEMPLATE_LANGUAGE_OPTIONS,
      },
      {
        field: "resendTemplateId" satisfies EmailTemplateFilterField,
        label:
          "emailTemplates.fields.resendTemplateId" satisfies EmailTemplatesMessageKey,
      },
      {
        field: "description" satisfies EmailTemplateFilterField,
        label:
          "emailTemplates.fields.description" satisfies EmailTemplatesMessageKey,
      },
    ],
  });
  return { ...config, path };
}
