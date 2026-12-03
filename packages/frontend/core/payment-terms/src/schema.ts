import { formOptions } from "@tanstack/react-form-nextjs";
import { paymentTermBodySchema, type PaymentTermBody } from "@dafne/contracts";
import { formSchema, translationRows, type TranslationRow } from "@dafne/frontend-forms";
import type { PaymentTermDetail } from "./types.ts";

/** The fields a payment term translates. */
export const PAYMENT_TERM_TRANSLATED = ["description"] as const;

/** Form values: every field is text, "" when blank (translations: a row per other language). Keys follow the contract. */
export type PaymentTermFormValues = Record<
  Exclude<keyof PaymentTermBody, "days" | "active" | "translations">,
  string
> & {
  days: number;
  active: boolean;
  translations: TranslationRow<(typeof PAYMENT_TERM_TRANSLATED)[number]>[];
};

/**
 * The form validates with the backend's own schema (same rules and
 * messages), which turns "" in optional fields into null.
 */
export const paymentTermSchema = formSchema<PaymentTermFormValues>()(
  paymentTermBodySchema,
);

/** Form values for a new payment term, or for editing `paymentTerm`. */
export function paymentTermFormOpts(paymentTerm?: PaymentTermDetail) {
  return formOptions({
    defaultValues: {
      id: paymentTerm?.id ?? "",
      description: paymentTerm?.description ?? "",
      days: paymentTerm?.days ?? 0,
      active: paymentTerm?.active ?? true,
      translations: translationRows(PAYMENT_TERM_TRANSLATED, paymentTerm?.translations),
    } satisfies PaymentTermFormValues as PaymentTermFormValues,
  });
}
