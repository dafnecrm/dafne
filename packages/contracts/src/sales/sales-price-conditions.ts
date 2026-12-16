import { z } from "zod";
import { optionalText, pageQuery, SORT_DIRECTIONS, type Page } from "../common.ts";
import {
  PRICE_CONDITION_SORT_FIELDS,
  PRICE_CONDITION_UOM_KINDS,
  priceConditionFields,
  refinePriceCondition,
  type ListedPriceCondition,
  type PriceConditionDetail,
} from "../core/price-conditions.ts";
import type { SalesOrderTypeSummary } from "./sales-orders.ts";

/*
 * Sales price conditions: a core price condition (price-conditions.ts) with
 * the sales dimensions, the sales order type. Their id is the core
 * condition's.
 */

/* ---------- Requests ---------- */

/**
 * Body of POST /sales-price-conditions and PUT /sales-price-conditions/:id:
 * a price condition's fields and the sales order type. PUT replaces the
 * whole condition: omitted optional fields are cleared.
 */
export const salesPriceConditionBodySchema = z
  .strictObject({
    ...priceConditionFields,
    /** Only quotations and orders of this type; null: any. */
    salesOrderTypeId: optionalText(z.string().max(5)),
  })
  .superRefine(refinePriceCondition);

/** What a client sends: blank optional fields may be "", null or missing. */
export type SalesPriceConditionBodyInput = z.input<typeof salesPriceConditionBodySchema>;
/** What the backend gets after validation: blanks are null. */
export type SalesPriceConditionBody = z.output<typeof salesPriceConditionBodySchema>;

/** Sales price condition fields the list can be sorted by. */
export const SALES_PRICE_CONDITION_SORT_FIELDS = [
  ...PRICE_CONDITION_SORT_FIELDS,
  "salesOrderTypeId",
] as const;
export type SalesPriceConditionSortField = (typeof SALES_PRICE_CONDITION_SORT_FIELDS)[number];

/**
 * Sales price condition fields the list can be filtered by, each a query
 * param of its own. Filters combine with AND; the name matches text it
 * contains, the others exactly.
 */
export const SALES_PRICE_CONDITION_FILTER_FIELDS = [
  "id",
  "name",
  "active",
  "customerId",
  "productId",
  "uomKind",
  "salesOrderTypeId",
] as const;
export type SalesPriceConditionFilterField = (typeof SALES_PRICE_CONDITION_FILTER_FIELDS)[number];

const idParam = z
  .string()
  .regex(/^\s*\d{0,9}\s*$/)
  .optional();

/** Query string of GET /sales-price-conditions. Deleted conditions are never listed. */
export const listSalesPriceConditionsQuerySchema = z.strictObject({
  ...pageQuery,
  id: idParam,
  name: z.string().max(100).optional(),
  active: z.enum(["true", "false"]).optional(),
  customerId: idParam,
  productId: idParam,
  uomKind: z.enum(PRICE_CONDITION_UOM_KINDS).optional(),
  salesOrderTypeId: z.string().max(5).optional(),
  /** Defaults to priority. */
  sortBy: z.enum(SALES_PRICE_CONDITION_SORT_FIELDS).optional(),
  /** Defaults to desc. */
  sortDirection: z.enum(SORT_DIRECTIONS).optional(),
});
export type ListSalesPriceConditionsQuery = z.output<typeof listSalesPriceConditionsQuerySchema>;

/* ---------- Responses (dates as Date; clients get Json<T>) ---------- */

/** A sales price condition in GET /sales-price-conditions. */
export interface ListedSalesPriceCondition extends ListedPriceCondition {
  salesOrderTypeId: string | null;
}

/** Response of GET /sales-price-conditions. */
export type SalesPriceConditionsList = Page<ListedSalesPriceCondition>;

/**
 * Response of GET /sales-price-conditions/:id, POST /sales-price-conditions
 * and PUT /sales-price-conditions/:id.
 */
export interface SalesPriceConditionDetail extends PriceConditionDetail {
  salesOrderTypeId: string | null;
  /** Its description in the request's language. */
  salesOrderType: SalesOrderTypeSummary | null;
}
