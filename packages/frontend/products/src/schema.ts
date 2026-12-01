import { formOptions } from "@tanstack/react-form-nextjs";
import { productBodySchema, type ProductBody } from "@dafne/contracts";
import { formSchema, translationRows, type TranslationRow } from "@dafne/frontend-forms";
import type { ProductDetail } from "./types.ts";

/** A unit the product is also sold in ("" until one is chosen). */
export interface ProductUnitFormValues {
  uomId: string;
}

/** The fields a product translates. */
export const PRODUCT_TRANSLATED = ["name", "description"] as const;

/**
 * Form values: every field is text, "" when blank, but the units and the
 * translations (a row per other language). Keys follow the contract.
 */
export type ProductFormValues = Record<Exclude<keyof ProductBody, "units" | "translations">, string> & {
  units: ProductUnitFormValues[];
  translations: TranslationRow<(typeof PRODUCT_TRANSLATED)[number]>[];
};

/**
 * The form validates with the backend's own schema (same rules and
 * messages), which turns "" in optional fields into null.
 */
export const productSchema = formSchema<ProductFormValues>()(productBodySchema);

/** Form values for a new product, or for editing `product`. */
export function productFormOpts(product?: ProductDetail) {
  return formOptions({
    defaultValues: {
      name: product?.name ?? "",
      description: product?.description ?? "",
      price: product?.price != null ? String(product.price) : "",
      uomId: product?.uomId ?? "",
      units:
        product?.units.map(({ uomId }) => ({ uomId })) ?? [],
      translations: translationRows(PRODUCT_TRANSLATED, product?.translations),
    } satisfies ProductFormValues as ProductFormValues,
  });
}
