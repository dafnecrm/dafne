import { formOptions } from "@tanstack/react-form-nextjs";
import {
  priceConditionBodySchema,
  type PriceConditionUomKind,
} from "@dafne/contracts";
import { formSchema } from "@dafne/frontend-forms";
import type { PriceConditionDetail } from "./types.ts";
import { type PriceConditionsMessageKey } from "./messages/index.ts";

/** Form values: text fields are "" when blank, the selects null. Keys follow the contract. */
export interface PriceConditionFormValues {
  name: string;
  priority: string;
  discountPercent: string;
  validFrom: string;
  validTo: string;
  active: boolean;
  /** CustomerSelectField's value: the id as text, "" when none. */
  customerId: string;
  /** ProductSelectField's value: the id, null when none. */
  productId: number | null;
  uomKind: PriceConditionUomKind | null;
  minQuantity: string;
  minQuantityUomId: string | null;
}

/**
 * The form validates with the backend's own schema (same rules and
 * messages), which turns "" in optional fields into null.
 */
export const priceConditionSchema = formSchema<PriceConditionFormValues>()(
  priceConditionBodySchema,
);

export const UOM_KIND_OPTIONS = [
  { value: "weight", label: "priceConditions.uomKind.weight" },
  { value: "volume", label: "priceConditions.uomKind.volume" },
  { value: "length", label: "priceConditions.uomKind.length" },
  { value: "area", label: "priceConditions.uomKind.area" },
  { value: "count", label: "priceConditions.uomKind.count" },
  { value: "time", label: "priceConditions.uomKind.time" },
] satisfies {
  value: PriceConditionUomKind;
  label: PriceConditionsMessageKey;
}[];

/**
 * A price condition's form values, empty for a new one: areas' forms
 * (sales price conditions) spread them and add their own.
 */
export function priceConditionDefaults(
  priceCondition?: Omit<PriceConditionDetail, "createdBy" | "updatedBy">,
): PriceConditionFormValues {
  return {
    name: priceCondition?.name ?? "",
    priority: priceCondition?.priority?.toString() ?? "0",
    discountPercent: priceCondition?.discountPercent?.toString() ?? "",
    validFrom: priceCondition?.validFrom?.slice(0, 10) ?? "",
    validTo: priceCondition?.validTo?.slice(0, 10) ?? "",
    active: priceCondition?.active ?? true,
    customerId: priceCondition?.customerId?.toString() ?? "",
    productId: priceCondition?.productId ?? null,
    uomKind: priceCondition?.uomKind ?? null,
    minQuantity: priceCondition?.minQuantity?.toString() ?? "",
    minQuantityUomId: priceCondition?.minQuantityUomId ?? null,
  };
}

/** Form values for a new price condition, or for editing `priceCondition`. */
export function priceConditionFormOpts(priceCondition?: PriceConditionDetail) {
  return formOptions({ defaultValues: priceConditionDefaults(priceCondition) });
}
