import { z } from "zod";
import {
  pageQuery,
  SORT_DIRECTIONS,
  requiredText,
  type Page,
} from "./common.ts";
import { msg } from "./messages/index.ts";

/* ---------- Requests ---------- */

/**
 * Body of POST /payment-terms and PUT /payment-terms/:id. PUT replaces the
 * whole payment term: omitted optional fields are cleared.
 */
export const paymentTermBodySchema = z.strictObject({
  id: requiredText(5, msg("paymentTerms.id.required")),
  description: requiredText(255, msg("paymentTerms.description.required")),
  days: z.number({ error: msg("paymentTerms.days.required") }).int(),
  active: z
    .boolean()
    .nullish()
    .transform((value) => value ?? null),
});

/** What a client sends: blank optional fields may be "", null or missing. */
export type PaymentTermBodyInput = z.input<typeof paymentTermBodySchema>;
/** What the backend gets after validation: blanks are null. */
export type PaymentTermBody = z.output<typeof paymentTermBodySchema>;

/** Payment term fields the list can be sorted by. */
export const PAYMENT_TERM_SORT_FIELDS = [
  "id",
  "description",
  "days",
  "active",
  "createdAt",
  "updatedAt",
] as const;
export type PaymentTermSortField = (typeof PAYMENT_TERM_SORT_FIELDS)[number];

/**
 * Payment term fields the list can be filtered by, each a query param of
 * its own. Filters combine with AND and match text the field contains
 * (the id and the keys to other records match exactly).
 */
export const PAYMENT_TERM_FILTER_FIELDS = [
  "id",
  "description",
  "active",
] as const;
export type PaymentTermFilterField =
  (typeof PAYMENT_TERM_FILTER_FIELDS)[number];

/** Query string of GET /payment-terms. Deleted payment terms are never listed. */
export const listPaymentTermsQuerySchema = z.strictObject({
  ...pageQuery,
  id: z.string().max(5).optional(),
  description: z.string().max(255).optional(),
  active: z.enum(["true", "false"]).optional(),
  /** Defaults to id. */
  sortBy: z.enum(PAYMENT_TERM_SORT_FIELDS).optional(),
  /** Defaults to desc. */
  sortDirection: z.enum(SORT_DIRECTIONS).optional(),
});
export type ListPaymentTermsQuery = z.output<
  typeof listPaymentTermsQuerySchema
>;

/* ---------- Responses (dates as Date; clients get Json<T>) ---------- */

/** A payment term in GET /payment-terms. */
export interface ListedPaymentTerm {
  id: string;
  description: string;
  days: number;
  active: boolean | null;
  createdAt: Date;
  updatedAt: Date;
}

/** Response of GET /payment-terms. */
export type PaymentTermsList = Page<ListedPaymentTerm>;

/** A user who created or last updated a payment term; null if since removed. */
export interface PaymentTermUser {
  id: string;
  name: string;
}

/** Response of GET /payment-terms/:id, POST /payment-terms and PUT /payment-terms/:id. */
export interface PaymentTermDetail extends ListedPaymentTerm {
  createdBy: PaymentTermUser | null;
  updatedBy: PaymentTermUser | null;
  /** Always null: deleted payment terms aren't returned. */
  deletedAt: Date | null;
}
