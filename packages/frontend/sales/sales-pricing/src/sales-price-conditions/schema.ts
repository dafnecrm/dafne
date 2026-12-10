import { formOptions } from "@tanstack/react-form-nextjs";
import { salesPriceConditionBodySchema } from "@dafne/contracts";
import { formSchema } from "@dafne/frontend-forms";
import {
  priceConditionDefaults,
  type PriceConditionFormValues,
} from "@dafne/frontend-pricing/price-conditions/schema";
import type { SalesPriceConditionDetail } from "./types.ts";

/** Form values: a price condition's, plus the sales order type ("" for any). */
export interface SalesPriceConditionFormValues extends PriceConditionFormValues {
  salesOrderTypeId: string;
}

/**
 * The form validates with the backend's own schema (same rules and
 * messages), which turns "" in optional fields into null.
 */
export const salesPriceConditionSchema =
  formSchema<SalesPriceConditionFormValues>()(salesPriceConditionBodySchema);

/** Form values for a new sales price condition, or for editing `salesPriceCondition`. */
export function salesPriceConditionFormOpts(salesPriceCondition?: SalesPriceConditionDetail) {
  return formOptions({
    defaultValues: {
      ...priceConditionDefaults(salesPriceCondition),
      salesOrderTypeId: salesPriceCondition?.salesOrderTypeId ?? "",
    } satisfies SalesPriceConditionFormValues as SalesPriceConditionFormValues,
  });
}
