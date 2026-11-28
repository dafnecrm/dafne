import { formOptions } from "@tanstack/react-form-nextjs";
import { paymentTermBodySchema, type PaymentTermBody } from "@dafne/contracts";
import { formSchema } from "@dafne/frontend-forms";
import type { PaymentTermDetail } from "@/lib/payment-terms";

/** Form values: every field is text, "" when blank. Keys follow the contract. */
export type PaymentTermFormValues = Record<
  Exclude<keyof PaymentTermBody, "days" | "active">,
  string
> & {
  days: number;
  active: boolean;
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
    } satisfies PaymentTermFormValues as PaymentTermFormValues,
  });
}
