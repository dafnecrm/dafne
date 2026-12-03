import { formOptions } from "@tanstack/react-form-nextjs";
import {
  salesOrderTypeBodySchema,
  type SalesOrderTypeBody,
} from "@dafne/contracts";
import { formSchema, translationRows, type TranslationRow } from "@dafne/frontend-forms";
import type { SalesOrderTypeDetail } from "./types.ts";

/** The fields a sales order type translates. */
export const SALES_ORDER_TYPE_TRANSLATED = ["description"] as const;

/** Form values: every field is text, "" when blank (translations: a row per other language). Keys follow the contract. */
export type SalesOrderTypeFormValues = Record<
  Exclude<keyof SalesOrderTypeBody, "active" | "translations">,
  string
> & {
  active: boolean;
  translations: TranslationRow<(typeof SALES_ORDER_TYPE_TRANSLATED)[number]>[];
};

/**
 * The form validates with the backend's own schema (same rules and
 * messages), which turns "" in optional fields into null.
 */
export const salesOrderTypeSchema = formSchema<SalesOrderTypeFormValues>()(
  salesOrderTypeBodySchema,
);

/** Form values for a new sales order type, or for editing `salesOrderType`. */
export function salesOrderTypeFormOpts(salesOrderType?: SalesOrderTypeDetail) {
  return formOptions({
    defaultValues: {
      id: salesOrderType?.id ?? "",
      description: salesOrderType?.description ?? "",
      active: salesOrderType?.active ?? true,
      translations: translationRows(SALES_ORDER_TYPE_TRANSLATED, salesOrderType?.translations),
    } satisfies SalesOrderTypeFormValues as SalesOrderTypeFormValues,
  });
}
