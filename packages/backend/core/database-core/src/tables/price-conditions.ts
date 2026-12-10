import { defineRelationsPart, sql } from 'drizzle-orm';
import {
  index,
  timestamp,
  varchar,
  serial,
  integer,
  numeric,
  check,
  date,
  boolean,
  text,
} from 'drizzle-orm/pg-core';
import { user } from '../auth.js';
import { coreSchema } from './core.js';
import { customer } from './customers.js';
import { product } from './products.js';
import { uom } from './uoms.js';

/**
 * A price condition: a discount on the items of quotations and orders that
 * match it (dates, customer, product, the kind of the product's unit, a
 * quantity). Every set column must match; among the matching conditions
 * the highest priority wins (docs/pricing.md). Areas add dimensions of
 * their own in tables of theirs (e.g. `sales.sales_price_condition`). Deletion is logical: `deletedAt` is
 * set and the row is hidden from every query, but kept in the table.
 */
export const priceCondition = coreSchema.table(
  'price_condition',
  {
    id: serial('id').primaryKey(),
    name: varchar('name', { length: 100 }).notNull(),
    /** Highest wins among the conditions that match an item. */
    priority: integer('priority').notNull(),
    /** The discount, in percent of the list price (0 < x ≤ 100). */
    discountPercent: numeric('discount_percent', {
      precision: 5,
      scale: 2,
      mode: 'number',
    }).notNull(),
    /** First day it applies (inclusive); null: no start. */
    validFrom: date('valid_from', { mode: 'date' }),
    /** Last day it applies (inclusive); null: no end. */
    validTo: date('valid_to', { mode: 'date' }),
    active: boolean('active').notNull().default(true),
    customerId: integer('customer_id').references(() => customer.id, {
      onDelete: 'restrict',
    }),
    productId: integer('product_id').references(() => product.id, {
      onDelete: 'restrict',
    }),
    /** Only products whose base unit is of this kind. */
    uomKind: text('uom_kind', {
      enum: ['weight', 'volume', 'length', 'area', 'count', 'time'],
    }),
    /**
     * Applies when the item's quantity, in `minQuantityUomId`, is greater
     * than this (both set or neither).
     */
    minQuantity: numeric('min_quantity', {
      precision: 18,
      scale: 6,
      mode: 'number',
    }),
    minQuantityUomId: varchar('min_quantity_uom_id', { length: 10 }).references(
      () => uom.id,
      { onDelete: 'restrict' },
    ),
    createdAt: timestamp('created_at', { precision: 3, withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { precision: 3, withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
    deletedAt: timestamp('deleted_at', { precision: 3, withTimezone: true }),
    // Nullable so removing a user keeps the price conditions they touched.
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
    index('price_condition_deletedAt_idx').on(table.deletedAt),
    index('price_condition_priority_idx').on(table.priority),
    index('price_condition_customerId_idx').on(table.customerId),
    index('price_condition_productId_idx').on(table.productId),
    index('price_condition_minQuantityUomId_idx').on(table.minQuantityUomId),
    index('price_condition_active_idx').on(table.active, table.deletedAt),
    check(
      'price_condition_discount_range',
      sql`${table.discountPercent} > 0 and ${table.discountPercent} <= 100`,
    ),
    check(
      'price_condition_valid_range',
      sql`${table.validFrom} is null or ${table.validTo} is null or ${table.validTo} >= ${table.validFrom}`,
    ),
    check(
      'price_condition_min_quantity',
      sql`(${table.minQuantity} is null) = (${table.minQuantityUomId} is null) and (${table.minQuantity} is null or ${table.minQuantity} >= 0)`,
    ),
  ],
);

export const priceConditionRelations = defineRelationsPart(
  { user, priceCondition, customer, product, uom },
  (r) => ({
    priceCondition: {
      createdBy: r.one.user({
        from: r.priceCondition.createdById,
        to: r.user.id,
        alias: 'priceConditionCreatedBy',
      }),
      updatedBy: r.one.user({
        from: r.priceCondition.updatedById,
        to: r.user.id,
        alias: 'priceConditionUpdatedBy',
      }),
      customer: r.one.customer({
        from: r.priceCondition.customerId,
        to: r.customer.id,
        alias: 'priceConditionCustomer',
      }),
      product: r.one.product({
        from: r.priceCondition.productId,
        to: r.product.id,
        alias: 'priceConditionProduct',
      }),
      minQuantityUom: r.one.uom({
        from: r.priceCondition.minQuantityUomId,
        to: r.uom.id,
        alias: 'priceConditionMinQuantityUom',
      }),
    },
    customer: {
      priceConditions: r.many.priceCondition({
        from: r.customer.id,
        to: r.priceCondition.customerId,
        alias: 'priceConditionCustomer',
      }),
    },
    product: {
      priceConditions: r.many.priceCondition({
        from: r.product.id,
        to: r.priceCondition.productId,
        alias: 'priceConditionProduct',
      }),
    },
    uom: {
      priceConditions: r.many.priceCondition({
        from: r.uom.id,
        to: r.priceCondition.minQuantityUomId,
        alias: 'priceConditionMinQuantityUom',
      }),
    },
  }),
);
