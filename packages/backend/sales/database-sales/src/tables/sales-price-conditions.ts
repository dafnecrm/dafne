import { defineRelationsPart } from 'drizzle-orm';
import { foreignKey, index, integer, varchar } from 'drizzle-orm/pg-core';
import { salesSchema } from './sales.js';
import { priceCondition } from '../core.js';
import { salesOrderType } from './sales-order-types.js';

/**
 * The sales dimensions of a price condition (docs/sales-pricing.md): its key is
 * the core condition's, which holds the rest (dates, customer, product,
 * quantity, discount) and who created, updated or deleted it. A condition
 * with a row here applies only to the sales documents it matches; one
 * without applies to every area.
 */
export const salesPriceCondition = salesSchema.table(
  'sales_price_condition',
  {
    /** The core condition's id, the sales one's too. @api readonly */
    conditionId: integer('condition_id')
      .primaryKey()
      .references(() => priceCondition.id, { onDelete: 'cascade' }),
    /** Only quotations and orders of this type; null: any. */
    salesOrderTypeId: varchar('sales_order_type_id', { length: 5 }),
  },
  (table) => [
    index('sales_price_condition_salesOrderTypeId_idx').on(table.salesOrderTypeId),
    // Named: the default name is too long, so Postgres would get a hash.
    foreignKey({
      name: 'sales_price_condition_type_fkey',
      columns: [table.salesOrderTypeId],
      foreignColumns: [salesOrderType.id],
    }).onDelete('restrict'),
  ],
);

export const salesPriceConditionRelations = defineRelationsPart(
  { salesPriceCondition, priceCondition, salesOrderType },
  (r) => ({
    salesPriceCondition: {
      condition: r.one.priceCondition({
        from: r.salesPriceCondition.conditionId,
        to: r.priceCondition.id,
        optional: false,
        alias: 'salesPriceConditionCondition',
      }),
      salesOrderType: r.one.salesOrderType({
        from: r.salesPriceCondition.salesOrderTypeId,
        to: r.salesOrderType.id,
        alias: 'salesPriceConditionSalesOrderType',
      }),
    },
    priceCondition: {
      salesPriceCondition: r.one.salesPriceCondition({
        from: r.priceCondition.id,
        to: r.salesPriceCondition.conditionId,
        alias: 'salesPriceConditionCondition',
      }),
    },
    salesOrderType: {
      salesPriceConditions: r.many.salesPriceCondition({
        from: r.salesOrderType.id,
        to: r.salesPriceCondition.salesOrderTypeId,
        alias: 'salesPriceConditionSalesOrderType',
      }),
    },
  }),
);
