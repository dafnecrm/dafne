import { defineRelationsPart } from 'drizzle-orm';
import { index, primaryKey, timestamp, varchar, serial, integer, numeric, text, date } from 'drizzle-orm/pg-core';
import { user } from '../auth.js';
import { customer, product, uom, paymentTerm } from '../core.js';
import { salesSchema } from './sales.js';
import { salesOrder } from './sales-orders.js';

/**
 * An invoice managed by the users. Deletion is logical: `deletedAt` is
 * set and the row is hidden from every query, but kept in the table.
 */
export const invoice = salesSchema.table(
  'invoice',
  {
    id: serial('id').primaryKey(),
    customerId: integer('customer_id')
      .notNull()
      .references(() => customer.id, { onDelete: 'restrict' }),
    salesOrderId: integer('sales_order_id')
      .notNull()
      .references(() => salesOrder.id, { onDelete: 'restrict' }),
    /**
     * Sent by the form, but moved by the state machine, never written
     * by the insert or update. @api nosave
     */
    status: text('status', {
      enum: ['draft', 'sent', 'paid', 'cancelled'],
    })
      .default('draft')
      .notNull(),
    /**
     * The invoice's payment term: its days give the due date of the. 
     * Null: due on the invoice's date.
     * @api detail
     */
    paymentTermId: varchar('payment_term_id', { length: 5 }).references(
      () => paymentTerm.id,
      { onDelete: 'restrict' },
    ),
    dueAt: date('due_at', { mode: 'date' }).notNull(),
    /** @api readonly, detail */
    sentAt: timestamp('sent_at', { precision: 3, withTimezone: true }),
    /** @api readonly, detail */
    paidAt: timestamp('paid_at', { precision: 3, withTimezone: true }),
    /** @api readonly, detail */
    cancelledAt: timestamp('cancelled_at', { precision: 3, withTimezone: true }),
    notes: text('notes'),
    createdAt: timestamp('created_at', { precision: 3, withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { precision: 3, withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
    deletedAt: timestamp('deleted_at', { precision: 3, withTimezone: true }),
    // Nullable so removing a user keeps the invoices they touched.
    createdById: varchar('created_by_id', { length: 36 }).references(
      () => user.id,
      { onDelete: 'set null' },
    ),
    updatedById: varchar('updated_by_id', { length: 36 }).references(
      () => user.id,
      { onDelete: 'set null' },
    ),
  },
  (table) => [
    index('invoice_deletedAt_idx').on(table.deletedAt),
    index('invoice_customerId_idx').on(table.customerId),
    index('invoice_salesOrderId_idx').on(table.salesOrderId),
  ],
);

/**
 * The items of an invoice: the same columns as a sales order's, priced the
 * same way (from its sales order's prices when made from one).
 */
export const invoiceItem = salesSchema.table(
  'invoice_item',
  {
    invoiceId: integer('invoice_id')
      .notNull()
      .references(() => invoice.id, { onDelete: 'cascade' }),
    /** Chosen by the user, not the list's order. @api input */
    position: integer('position').notNull(),
    productId: integer('product_id')
      .notNull()
      .references(() => product.id, { onDelete: 'restrict' }),
    /** In `uomId`, the unit the user picked. */
    quantity: numeric('quantity', {
      precision: 18,
      scale: 6,
      mode: 'number',
    }).notNull(),
    /**
     * The product's base unit, or one that converts to it: the base unit
     * when the body leaves it out. @api optional
     */
    uomId: varchar('uom_id', { length: 10 })
      .notNull()
      .references(() => uom.id, { onDelete: 'restrict' }),
    /**
     * The item's price: the product's price (of its base unit) × the base
     * quantity, when the item was set. @api readonly
     */
    price: numeric('price', { precision: 14, scale: 2, mode: 'number' }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.invoiceId, table.position] }),
    index('invoice_item_productId_idx').on(table.productId),
    index('invoice_item_uomId_idx').on(table.uomId),
  ],
);

export const invoiceRelations = defineRelationsPart({ user, invoice, customer, salesOrder, invoiceItem, product, uom, paymentTerm }, (r) => ({
  invoice: {
    createdBy: r.one.user({
      from: r.invoice.createdById,
      to: r.user.id,
      alias: 'invoiceCreatedBy',
    }),
    updatedBy: r.one.user({
      from: r.invoice.updatedById,
      to: r.user.id,
      alias: 'invoiceUpdatedBy',
    }),
    customer: r.one.customer({
      from: r.invoice.customerId,
      to: r.customer.id,
      alias: 'invoiceCustomer',
      optional: false,
    }),
    salesOrder: r.one.salesOrder({
      from: r.invoice.salesOrderId,
      to: r.salesOrder.id,
      alias: 'invoiceSalesOrder',
      optional: false,
    }),
    items: r.many.invoiceItem({
      from: r.invoice.id,
      to: r.invoiceItem.invoiceId,
    }),
    paymentTerm: r.one.paymentTerm({
      from: r.invoice.paymentTermId,
      to: r.paymentTerm.id,
      alias: 'invoicePaymentTerm'
    })
  },
  invoiceItem: {
    invoice: r.one.invoice({
      from: r.invoiceItem.invoiceId,
      to: r.invoice.id,
      optional: false,
    }),
    product: r.one.product({
      from: r.invoiceItem.productId,
      to: r.product.id,
      optional: false,
    }),
    uom: r.one.uom({
      from: r.invoiceItem.uomId,
      to: r.uom.id,
      optional: false,
    }),
  },
}));
