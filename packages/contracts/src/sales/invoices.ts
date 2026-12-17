import { z } from "zod";
import { pageQuery, SORT_DIRECTIONS, requiredId, type Page, requiredNumber, requiredInt, optionalText } from "../common.ts";
import { msg } from "../messages/index.ts";
import { documentItemsSchema, type SalesOrderDetailItem, type SalesOrderTypeSummary } from "./sales-orders.ts";
import { CustomerPaymentTerm } from "../core/customers.ts";
import type { UserInfo } from "../auth/users.ts";

/* ---------- Requests ---------- */

/**
 * An item: `quantity` is in `uomId`, the product's base unit when left out,
 * or a unit the product converts to (GET /products/:id/uoms).
 */
export const invoiceItemBodySchema = z.strictObject({
  productId: requiredId(msg('salesOrders.items.productId.required')),
  quantity: requiredNumber(msg('salesOrders.items.quantity.required')).positive({
    error: msg('salesOrders.items.quantity.positive'),
  }),
  uomId: optionalText(z.string().max(10)),
  position: requiredInt(msg('salesOrders.items.position.required')),
});

/** Values of invoice status. */
export const INVOICE_STATUSES = ['draft', 'sent', 'paid', 'cancelled'] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];

/** Body of POST /invoices/:id/status: the status to move the invoice to. */
export const invoiceStatusBodySchema = z.strictObject({
  status: z.enum(INVOICE_STATUSES, { error: msg("invoices.status.required") }),
});
export type InvoiceStatusBody = z.output<typeof invoiceStatusBodySchema>;

/**
 * Body of POST /invoices and PUT /invoices/:id. PUT replaces the
 * whole invoice: omitted optional fields are cleared.
 */
export const invoiceBodySchema = z.strictObject({
  customerId: requiredId(msg("invoices.customerId.required")),
  salesOrderId: requiredId(msg("invoices.salesOrderId.required")),
  /** Born in draft: another status moves through the state machine. */
  status: z.enum(INVOICE_STATUSES, { error: msg("invoices.status.required") }).optional(),
  paymentTermId: optionalText(z.string().max(5)),
  dueAt: z.coerce.date({ error: msg("common.date.invalid") }),
  notes: optionalText(z.string().max(65535)),
  items: documentItemsSchema,
});

/** What a client sends: blank optional fields may be "", null or missing. */
export type InvoiceBodyInput = z.input<typeof invoiceBodySchema>;
/** What the backend gets after validation: blanks are null. */
export type InvoiceBody = z.output<typeof invoiceBodySchema>;

/** Invoice fields the list can be sorted by. */
export const INVOICE_SORT_FIELDS = ["id", "status", "dueAt", 'notes', "createdAt", "updatedAt"] as const;
export type InvoiceSortField = (typeof INVOICE_SORT_FIELDS)[number];

/**
 * Invoice fields the list can be filtered by, each a query param of
 * its own. Filters combine with AND and match text the field contains
 * (the id and the keys to other records match exactly).
 */
export const INVOICE_FILTER_FIELDS = ["id", "customerId", "salesOrderId", "status", 'notes'] as const;
export type InvoiceFilterField = (typeof INVOICE_FILTER_FIELDS)[number];

/** Query string of GET /invoices. Deleted invoices are never listed. */
export const listInvoicesQuerySchema = z.strictObject({
  ...pageQuery,
  id: z
    .string()
    .regex(/^\s*\d{0,9}\s*$/)
    .optional(),
  customerId: z
    .string()
    .regex(/^\s*\d{0,9}\s*$/)
    .optional(),
  salesOrderId: z
    .string()
    .regex(/^\s*\d{0,9}\s*$/)
    .optional(),
  status: z.enum(INVOICE_STATUSES).optional(),
  notes: z.string().max(255).optional(),
  /** Defaults to id. */
  sortBy: z.enum(INVOICE_SORT_FIELDS).optional(),
  /** Defaults to desc. */
  sortDirection: z.enum(SORT_DIRECTIONS).optional(),
});
export type ListInvoicesQuery = z.output<typeof listInvoicesQuerySchema>;

/**
 * Query of GET /invoices/invoiced-positions: the sales order whose items'
 * positions to look up. The answer (`number[]`) lists the positions its
 * invoices already hold (deleted and cancelled ones don't count).
 */
export const invoicedPositionsQuerySchema = z.strictObject({
  salesOrderId: requiredId(msg("invoices.salesOrderId.required")),
});
export type InvoicedPositionsQuery = z.output<typeof invoicedPositionsQuerySchema>;

/* ---------- Responses (dates as Date; clients get Json<T>) ---------- */

/** An invoice's customer: its id and name. */
export interface InvoiceCustomer {
  id: number;
  name: string;
}

/** An invoice's sales order: its id and type (what names it). */
export interface InvoiceSalesOrder {
  id: number;
  type: SalesOrderTypeSummary;
}

/** Invoice payment terms */
export interface InvoicePaymentTerm {
  id: string;
  days: number | null;
  description: string | null;
}

/** An invoice in GET /invoices. */
export interface ListedInvoice {
  id: number;
  customerId: number;
  customer: InvoiceCustomer;
  salesOrderId: number;
  salesOrder: InvoiceSalesOrder;
  status: InvoiceStatus;
  dueAt: Date;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/** Response of GET /invoices. */
export type InvoicesList = Page<ListedInvoice>;

/**
 * An invoice's item: a sales order's, without the base quantity (invoice
 * items keep the quantity in its unit, and the price).
 */
/** An invoice item: its net price only (the order's discount stays on the order). */
export type InvoiceDetailItem = Omit<
  SalesOrderDetailItem,
  "baseQuantity" | "listPrice" | "discountPercent" | "priceConditionId"
>;

/** Response of GET /invoices/:id, POST /invoices and PUT /invoices/:id. */
export interface InvoiceDetail extends ListedInvoice {
  items: InvoiceDetailItem[];
  createdBy: UserInfo | null;
  updatedBy: UserInfo | null;
  paymentTermId: string | null;
  sentAt: Date | null;
  paidAt: Date | null;
  cancelledAt: Date | null;
  paymentTerm: InvoicePaymentTerm | null;
  /** Always null: deleted invoices aren't returned. */
  deletedAt: Date | null;
  /**
   * The statuses it can move to now (see INVOICE_STATES), its guards
   * may still refuse one. Empty when its status is final.
   */
  nextStatuses: InvoiceStatus[];
}

/** The sales order items */
export interface InvoiceItem {
  productId: number;
  quantity: number;
  uomId: string;
  price: number;
  position: number;
}
