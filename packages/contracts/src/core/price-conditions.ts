import { z } from "zod";
import {
  pageQuery,
  SORT_DIRECTIONS,
  requiredText,
  optionalText,
  optionalDate,
  optionalId,
  type Page,
} from "../common.ts";
import type { UserInfo } from "../auth/users.ts";
import type { UomSummary } from "./uoms.ts";
import { msg, type ContractMessageKey } from "../messages/index.ts";

/* ---------- Requests ---------- */

/** Values of price condition uomKind. */
export const PRICE_CONDITION_UOM_KINDS = [
  "weight",
  "volume",
  "length",
  "area",
  "count",
  "time",
] as const;
export type PriceConditionUomKind = (typeof PRICE_CONDITION_UOM_KINDS)[number];

/** A number, or a decimal as text (a form's input): a number either way. */
const decimal = (error: ContractMessageKey) =>
  z.union(
    [z.number(), z.string().trim().regex(/^-?\d+(\.\d+)?$/).transform(Number)],
    { error },
  );

/** A whole number, or one as text (a form's input); blank fails with `error`. */
const wholeNumber = (error: ContractMessageKey) =>
  z.preprocess(
    (value) =>
      typeof value === "string" ? (value.trim() === "" ? undefined : Number(value.trim())) : (value ?? undefined),
    z.number({ error }).int({ error }),
  );

/** The same, where blank, null or missing mean null. */
const optionalDecimal = (error: ContractMessageKey) =>
  z
    .union([z.literal(""), decimal(error)])
    .nullish()
    .transform((value) => (value === "" || value === undefined ? null : value));

/**
 * The fields of a price condition's body, for areas that add their own
 * (`salesPriceConditionBodySchema`): extend these, then refine with
 * `refinePriceCondition`.
 */
export const priceConditionFields = {
  name: requiredText(100, msg("priceConditions.name.required")),
  /** Highest wins among the conditions that match an item. */
  priority: wholeNumber(msg("priceConditions.priority.required")),
  /** In percent of the list price: more than 0, up to 100. */
  discountPercent: decimal(msg("priceConditions.discountPercent.required")),
  validFrom: optionalDate(msg("common.date.invalid")),
  validTo: optionalDate(msg("common.date.invalid")),
  active: z.boolean().optional(),
  customerId: optionalId(msg("priceConditions.customerId.required")),
  productId: optionalId(msg("priceConditions.productId.required")),
  /** Only products whose base unit is of this kind (the unit's, when left out). */
  uomKind: z
    .enum(PRICE_CONDITION_UOM_KINDS, {
      error: msg("priceConditions.uomKind.required"),
    })
    .or(z.literal(""))
    .nullish()
    .transform((value) => value || null),
  /** Applies when the item's quantity, in `minQuantityUomId`, is greater. */
  minQuantity: optionalDecimal(msg("common.number.invalid")),
  minQuantityUomId: optionalText(z.string().max(10)),
};

/** The rules across a price condition's fields, as issues of `ctx`. */
export function refinePriceCondition(
  body: {
    discountPercent: number;
    validFrom: Date | null;
    validTo: Date | null;
    minQuantity: number | null;
    minQuantityUomId: string | null;
  },
  ctx: z.RefinementCtx,
) {
  if (!(body.discountPercent > 0 && body.discountPercent <= 100)) {
    ctx.addIssue({
      code: "custom",
      path: ["discountPercent"],
      message: msg("priceConditions.discountPercent.range"),
    });
  }
  if (body.validFrom && body.validTo && body.validTo < body.validFrom) {
    ctx.addIssue({
      code: "custom",
      path: ["validTo"],
      message: msg("priceConditions.validTo.beforeFrom"),
    });
  }
  if (body.minQuantity !== null && body.minQuantity < 0) {
    ctx.addIssue({
      code: "custom",
      path: ["minQuantity"],
      message: msg("priceConditions.minQuantity.negative"),
    });
  }
  if ((body.minQuantity === null) !== (body.minQuantityUomId === null)) {
    ctx.addIssue({
      code: "custom",
      path: [body.minQuantity === null ? "minQuantity" : "minQuantityUomId"],
      message: msg("priceConditions.minQuantity.withUom"),
    });
  }
}

/**
 * Body of POST /price-conditions and PUT /price-conditions/:id. PUT replaces the
 * whole price condition: omitted optional fields are cleared.
 */
export const priceConditionBodySchema = z
  .strictObject(priceConditionFields)
  .superRefine(refinePriceCondition);

/** What a client sends: blank optional fields may be "", null or missing. */
export type PriceConditionBodyInput = z.input<typeof priceConditionBodySchema>;
/** What the backend gets after validation: blanks are null. */
export type PriceConditionBody = z.output<typeof priceConditionBodySchema>;

/** Price condition fields the list can be sorted by. */
export const PRICE_CONDITION_SORT_FIELDS = [
  "id",
  "name",
  "priority",
  "discountPercent",
  "validFrom",
  "validTo",
  "active",
  "uomKind",
  "minQuantity",
  "createdAt",
  "updatedAt",
] as const;
export type PriceConditionSortField =
  (typeof PRICE_CONDITION_SORT_FIELDS)[number];

/**
 * Price condition fields the list can be filtered by, each a query param of
 * its own. Filters combine with AND and match text the field contains
 * (the id and the keys to other records match exactly).
 */
export const PRICE_CONDITION_FILTER_FIELDS = [
  "id",
  "name",
  "active",
  "customerId",
  "productId",
  "uomKind",
  "minQuantityUomId",
] as const;
export type PriceConditionFilterField =
  (typeof PRICE_CONDITION_FILTER_FIELDS)[number];

/** Query string of GET /price-conditions. Deleted price conditions are never listed. */
export const listPriceConditionsQuerySchema = z.strictObject({
  ...pageQuery,
  id: z
    .string()
    .regex(/^\s*\d{0,9}\s*$/)
    .optional(),
  name: z.string().max(100).optional(),
  active: z.enum(["true", "false"]).optional(),
  customerId: z
    .string()
    .regex(/^\s*\d{0,9}\s*$/)
    .optional(),
  productId: z
    .string()
    .regex(/^\s*\d{0,9}\s*$/)
    .optional(),
  uomKind: z.enum(PRICE_CONDITION_UOM_KINDS).optional(),
  minQuantityUomId: z.string().max(10).optional(),
  /** Defaults to id. */
  sortBy: z.enum(PRICE_CONDITION_SORT_FIELDS).optional(),
  /** Defaults to desc. */
  sortDirection: z.enum(SORT_DIRECTIONS).optional(),
});
export type ListPriceConditionsQuery = z.output<
  typeof listPriceConditionsQuerySchema
>;

/* ---------- Responses (dates as Date; clients get Json<T>) ---------- */

/** A price condition in GET /price-conditions. */
export interface ListedPriceCondition {
  id: number;
  name: string;
  priority: number;
  discountPercent: number;
  validFrom: Date | null;
  validTo: Date | null;
  active: boolean;
  customerId: number | null;
  productId: number | null;
  uomKind: PriceConditionUomKind | null;
  minQuantity: number | null;
  minQuantityUomId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/** Response of GET /price-conditions. */
export type PriceConditionsList = Page<ListedPriceCondition>;

/** Response of GET /price-conditions/:id, POST /price-conditions and PUT /price-conditions/:id. */
export interface PriceConditionDetail extends ListedPriceCondition {
  customer: { id: number; name: string } | null;
  /** Its name in the request's language. */
  product: { id: number; name: string } | null;
  minQuantityUom: UomSummary | null;
  createdBy: UserInfo | null;
  updatedBy: UserInfo | null;
  /** Always null: deleted price conditions aren't returned. */
  deletedAt: Date | null;
}
