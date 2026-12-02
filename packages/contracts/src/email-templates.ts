import { z } from "zod";
import {
  pageQuery,
  SORT_DIRECTIONS,
  requiredText,
  optionalText,
  LANGUAGES,
  type Language,
  type Page,
} from "./common.ts";
import { msg } from "./messages/index.ts";

/* ---------- Requests ---------- */

/**
 * The events that send an email, each through a Resend template (subject
 * and body are written in Resend) filled with these variables, all strings
 * already formatted for the email (the template shows them as they are):
 * - `quotation.sent`: the quotation's PDF to its customer, in the customer's
 *   language; `quotationId` (`42`), `customerName`, `validUntil` (the
 *   customer's language: `31 dic 2026`), `total` (`12.500,00 €`),
 *   `senderName` (the user who sent it).
 * - `activity.reminder`: an activity due in two days, to its assignee; `name`
 *   (the assignee's), `activity`, `type`, `dueDate` (in `en`, Europe/Rome:
 *   `Dec 4, 2026, 9:30 AM`), `loginUrl` (the activity, through sign-in).
 */
export const EMAIL_TEMPLATE_EVENTS = [
  "quotation.sent",
  "invoice.sent",
  "activity.reminder",
] as const;
export type EmailTemplateEvent = (typeof EMAIL_TEMPLATE_EVENTS)[number];

/** The languages of a template: the app's. */
export const EMAIL_TEMPLATE_LANGUAGES = LANGUAGES;
export type EmailTemplateLanguage = Language;

/**
 * Body of POST /email-templates and PUT /email-templates/:id. PUT replaces the
 * whole email template: omitted optional fields are cleared.
 */
export const emailTemplateBodySchema = z.strictObject({
  event: z.enum(EMAIL_TEMPLATE_EVENTS, {
    error: msg("emailTemplates.event.required"),
  }),
  language: z.enum(EMAIL_TEMPLATE_LANGUAGES, {
    error: msg("emailTemplates.language.required"),
  }),
  resendTemplateId: requiredText(
    255,
    msg("emailTemplates.resendTemplateId.required"),
  ),
  description: optionalText(z.string().max(255)),
});

/** What a client sends: blank optional fields may be "", null or missing. */
export type EmailTemplateBodyInput = z.input<typeof emailTemplateBodySchema>;
/** What the backend gets after validation: blanks are null. */
export type EmailTemplateBody = z.output<typeof emailTemplateBodySchema>;

/** Email template fields the list can be sorted by. */
export const EMAIL_TEMPLATE_SORT_FIELDS = [
  "id",
  "event",
  "language",
  "resendTemplateId",
  "description",
  "createdAt",
  "updatedAt",
] as const;
export type EmailTemplateSortField =
  (typeof EMAIL_TEMPLATE_SORT_FIELDS)[number];

/**
 * Email template fields the list can be filtered by, each a query param of
 * its own. Filters combine with AND and match text the field contains
 * (the id and the keys to other records match exactly).
 */
export const EMAIL_TEMPLATE_FILTER_FIELDS = [
  "id",
  "event",
  "language",
  "resendTemplateId",
  "description",
] as const;
export type EmailTemplateFilterField =
  (typeof EMAIL_TEMPLATE_FILTER_FIELDS)[number];

/** Query string of GET /email-templates. Deleted email templates are never listed. */
export const listEmailTemplatesQuerySchema = z.strictObject({
  ...pageQuery,
  id: z
    .string()
    .regex(/^\s*\d{0,9}\s*$/)
    .optional(),
  event: z.enum(EMAIL_TEMPLATE_EVENTS).optional(),
  language: z.enum(EMAIL_TEMPLATE_LANGUAGES).optional(),
  resendTemplateId: z.string().max(255).optional(),
  description: z.string().max(255).optional(),
  /** Defaults to id. */
  sortBy: z.enum(EMAIL_TEMPLATE_SORT_FIELDS).optional(),
  /** Defaults to desc. */
  sortDirection: z.enum(SORT_DIRECTIONS).optional(),
});
export type ListEmailTemplatesQuery = z.output<
  typeof listEmailTemplatesQuerySchema
>;

/* ---------- Responses (dates as Date; clients get Json<T>) ---------- */

/** An email template in GET /email-templates. */
export interface ListedEmailTemplate {
  id: number;
  event: EmailTemplateEvent;
  language: EmailTemplateLanguage;
  resendTemplateId: string;
  description: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/** Response of GET /email-templates. */
export type EmailTemplatesList = Page<ListedEmailTemplate>;

/** A user who created or last updated an email template; null if since removed. */
export interface EmailTemplateUser {
  id: string;
  name: string;
}

/** Response of GET /email-templates/:id, POST /email-templates and PUT /email-templates/:id. */
export interface EmailTemplateDetail extends ListedEmailTemplate {
  createdBy: EmailTemplateUser | null;
  updatedBy: EmailTemplateUser | null;
  /** Always null: deleted email templates aren't returned. */
  deletedAt: Date | null;
}
