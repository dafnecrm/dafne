import { defineRelationsPart } from 'drizzle-orm';
import {
  index,
  integer,
  numeric,
  timestamp,
  varchar,
  text,
  primaryKey,
  serial,
  uniqueIndex,
  date,
} from 'drizzle-orm/pg-core';
import { salesSchema } from './sales.js';
import { user } from '../auth.js';
import { customer, priceCondition, product, uom } from '../core.js';
import { salesOrderType } from './sales-order-types.js';
import { quotation } from './quotations.js';

/**
 * A sales order managed by the users. Deletion is logical: `deletedAt` is
 * set and the row is hidden from every query, but kept in the table.
 */
export const salesOrder = salesSchema.table(
  'sales_order',
  {
    id: serial('id').primaryKey(),
    /**
     * Sent by the form, but moved by the state machine, never written
     * by the insert or update. @api nosave
     */
    status: text('status', {
      enum: ['draft', 'open', 'completed', 'cancelled', 'rejected'],
    })
      .default('draft')
      .notNull(),
    /** @api detail */
    notes: text('notes'),
    customerId: integer('customer_id')
      .notNull()
      .references(() => customer.id, { onDelete: 'restrict' }),
    typeId: varchar({ length: 5 })
      .notNull()
      .references(() => salesOrderType.id, { onDelete: 'restrict' }),
    /**
     * The quotation it was made from, when accepted; null for an order
     * entered on its own. @api readonly
     */
    quotationId: integer('quotation_id').references(() => quotation.id, {
      onDelete: 'restrict',
    }),
    /** @api readonly, detail */
    completedAt: timestamp('completed_at', { precision: 3, withTimezone: true }),
    /** @api readonly, detail */
    openAt: timestamp('open_at', { precision: 3, withTimezone: true }),
    createdAt: timestamp('created_at', { precision: 3, withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { precision: 3, withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
    deletedAt: timestamp('deleted_at', { precision: 3, withTimezone: true }),
    // Nullable so removing a user keeps the sales orders they touched.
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
    index('sales_order_deletedAt_idx').on(table.deletedAt),
    index('sales_order_customerId_idx').on(table.customerId),
    // One order per quotation (nulls don't clash: orders without one).
    uniqueIndex('sales_order_quotationId_idx').on(table.quotationId),
  ],
);

/**
 * Links sales orders and products (many-to-many). Its `order_id` column
 * keeps its name.
 */
export const salesOrderItem = salesSchema.table(
  'sales_order_item',
  {
    orderId: integer('order_id')
      .notNull()
      .references(() => salesOrder.id, { onDelete: 'cascade' }),
    productId: integer('product_id')
      .notNull()
      .references(() => product.id, { onDelete: 'cascade' }),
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
    /** The quantity in the product's base unit, computed on save. @api readonly */
    baseQuantity: numeric('base_quantity', {
      precision: 18,
      scale: 6,
      mode: 'number',
    }).notNull(),
    /**
     * The item's list price: the product's price (of its base unit) × the
     * base quantity, when the item was priced. @api readonly
     */
    listPrice: numeric('list_price', { precision: 14, scale: 2, mode: 'number' }).notNull(),
    /** The discount of `priceConditionId`, in percent of the list price. @api readonly */
    discountPercent: numeric('discount_percent', { precision: 5, scale: 2, mode: 'number' })
      .notNull()
      .default(0),
    /** The price condition that gave the discount, if any (docs/pricing.md). @api readonly */
    priceConditionId: integer('price_condition_id').references(() => priceCondition.id, {
      onDelete: 'set null',
    }),
    /** The item's net price: the list price less the discount. @api readonly */
    price: numeric('price', { precision: 14, scale: 2, mode: 'number' }).notNull(),
    /** Chosen by the user, not the list's order. @api input */
    position: integer('position').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.orderId, table.position] }),
    index('sales_order_item_productId_idx').on(table.productId),
    index('sales_order_item_uomId_idx').on(table.uomId),
    index('sales_order_item_priceConditionId_idx').on(table.priceConditionId),
  ],
);

export const salesOrderRelations = defineRelationsPart(
  { user, salesOrder, customer, salesOrderItem, salesOrderType, quotation },
  (r) => ({
    salesOrder: {
      createdBy: r.one.user({
        from: r.salesOrder.createdById,
        to: r.user.id,
        alias: 'salesOrderCreatedBy',
      }),
      updatedBy: r.one.user({
        from: r.salesOrder.updatedById,
        to: r.user.id,
        alias: 'salesOrderUpdatedBy',
      }),
      customer: r.one.customer({
        from: r.salesOrder.customerId,
        to: r.customer.id,
        optional: false,
        alias: 'salesOrderCustomer',
      }),
      items: r.many.salesOrderItem({
        from: r.salesOrder.id,
        to: r.salesOrderItem.orderId,
      }),
      type: r.one.salesOrderType({
        from: r.salesOrder.typeId,
        to: r.salesOrderType.id,
        optional: false,
        alias: 'salesOrderType',
      }),
      quotation: r.one.quotation({
        from: r.salesOrder.quotationId,
        to: r.quotation.id,
        alias: 'salesOrderQuotation',
      }),
    },
    quotation: {
      salesOrder: r.one.salesOrder({
        from: r.quotation.id,
        to: r.salesOrder.quotationId,
        alias: 'salesOrderQuotation',
      }),
    },
    customer: {
      salesOrders: r.many.salesOrder({
        from: r.customer.id,
        to: r.salesOrder.customerId,
        alias: 'salesOrderCustomer',
      }),
    },
  }),
);

export const salesOrderItemRelations = defineRelationsPart(
  { salesOrder, salesOrderItem, product, uom },
  (r) => ({
    salesOrderItem: {
      salesOrder: r.one.salesOrder({
        from: r.salesOrderItem.orderId,
        to: r.salesOrder.id,
        optional: false,
      }),
      // One product per item (productId is NOT NULL).
      product: r.one.product({
        from: r.salesOrderItem.productId,
        to: r.product.id,
        optional: false,
      }),
      uom: r.one.uom({
        from: r.salesOrderItem.uomId,
        to: r.uom.id,
        optional: false,
        alias: 'salesOrderItemUom',
      }),
    },
  }),
);
