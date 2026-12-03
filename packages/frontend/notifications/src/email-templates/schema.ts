import { formOptions } from "@tanstack/react-form-nextjs";
import {
  emailTemplateBodySchema,
  type EmailTemplateEvent,
  type EmailTemplateBody,
  LANGUAGES,
  type Language,
} from "@dafne/contracts";
import { formSchema } from "@dafne/frontend-forms";
import type { EmailTemplateDetail } from "./types.ts";
import { type EmailTemplatesMessageKey } from "./messages/index.ts";

/**
 * Form values: every field is text, "" when blank, except the event and
 * the language (selects). Keys follow the contract.
 */
export type EmailTemplateFormValues = Record<
  Exclude<keyof EmailTemplateBody, "event" | "language">,
  string
> & {
  event: EmailTemplateEvent;
  language: Language;
};

/**
 * The form validates with the backend's own schema (same rules and
 * messages), which turns "" in optional fields into null.
 */
export const emailTemplateSchema = formSchema<EmailTemplateFormValues>()(
  emailTemplateBodySchema,
);

export const EVENT_OPTIONS = [
  { value: "quotation.sent", label: "emailTemplates.event.quotation.sent" },
  { value: "invoice.sent", label: "emailTemplates.event.invoice.sent" },
  {
    value: "activity.reminder",
    label: "emailTemplates.event.activity.reminder",
  },
] satisfies { value: EmailTemplateEvent; label: EmailTemplatesMessageKey }[];

/**
 * Form values for a new email template (in `language`, the user's, when
 * it is one of LANGUAGES), or for editing `emailTemplate`.
 */
export function emailTemplateFormOpts(
  emailTemplate?: EmailTemplateDetail,
  language?: string,
) {
  return formOptions({
    defaultValues: {
      event: emailTemplate?.event ?? "quotation.sent",
      language:
        emailTemplate?.language ??
        LANGUAGES.find((option) => option === language) ??
        LANGUAGES[0],
      resendTemplateId: emailTemplate?.resendTemplateId ?? "",
      description: emailTemplate?.description ?? "",
    } satisfies EmailTemplateFormValues as EmailTemplateFormValues,
  });
}
