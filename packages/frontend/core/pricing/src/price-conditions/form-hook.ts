import { createAppFormHook } from "@dafne/frontend-forms/client";
import { CustomerSelectField } from "@dafne/frontend-customers/components/customer-select-field";
import { ProductSelectField } from "@dafne/frontend-products/components/product-select-field";
import { revalidateLogic } from "@tanstack/react-form-nextjs";
import { priceConditionDefaults, priceConditionSchema } from "./schema.ts";

/**
 * The price condition forms' hook: the generic fields plus the customer
 * and product pickers. An area's form (sales price conditions) makes its
 * own with these and its own pickers.
 */
export const useAppForm = createAppFormHook({ CustomerSelectField, ProductSelectField });

/** A price condition's form, as PriceConditionForm makes it (its type: PriceConditionFieldsForm). */
export function usePriceConditionForm() {
  return useAppForm({
    defaultValues: priceConditionDefaults(),
    validationLogic: revalidateLogic(),
    validators: { onDynamic: priceConditionSchema },
  });
}

/**
 * The form `PriceConditionFields` renders into. An area's form has more
 * values (and pickers): it passes itself cast to this type.
 */
export type PriceConditionFieldsForm = ReturnType<typeof usePriceConditionForm>;
