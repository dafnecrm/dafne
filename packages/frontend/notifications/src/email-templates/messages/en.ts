/**
 * Email template texts in English. The source of truth: it.ts must have the
 * same keys (EmailTemplatesMessages), and the apps merge them under
 * `emailTemplates`.
 */
export const en = {
  title: "Email templates",
  singular: "Email template",
  new: "New email template",
  all: "All email templates",
  noun: "email templates",
  create: "Create email template",
  editMeta: "Edit email template",
  newDescription: "The email template's details.",
  editDescription: "Saving replaces the email template's details.",
  empty: {
    title: "No email templates found",
    filtered: "No email template where {filter}.",
    none: "Add your first email template to get started.",
  },
  deleteDescription: "The email template will no longer be listed or editable.",
  notFound: "This email template no longer exists.",
  sections: { details: "Details" },
  hint: "Subject and body are written in Resend: here, which Resend template each event's emails use, by the recipient's language (else English).",
  event: {
    quotation: { sent: "Quotation sent to the customer" },
    invoice: { sent: "Invoice sent to the customer" },
    activity: { reminder: "Activity reminder" },
  },
  languages: { en: "English", it: "Italian" },
  fields: {
    createdAt: "Added",
    id: "Email template ID",
    event: "Event",
    language: "Language",
    resendTemplateId: "Resend template ID",
    description: "Description",
  },
};

/** The shape every language must have: same keys, any text. */
type Shape<T> = { [K in keyof T]: T[K] extends string ? string : Shape<T[K]> };
export type EmailTemplatesMessages = Shape<typeof en>;

type Paths<T> = {
  [K in keyof T & string]: T[K] extends string ? K : `${K}.${Paths<T[K]>}`;
}[keyof T & string];

/** A full key of these texts, e.g. "emailTemplates.fields.id". */
export type EmailTemplatesMessageKey =
  `emailTemplates.${Paths<EmailTemplatesMessages>}`;
