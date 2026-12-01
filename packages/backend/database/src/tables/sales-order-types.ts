import { TRANSLATION_LANGUAGES } from '@dafne/contracts';
import { defineRelationsPart } from 'drizzle-orm';
import { boolean, index, primaryKey, text, timestamp, varchar } from 'drizzle-orm/pg-core';
import { user } from '../auth.js';
import { salesSchema } from './sales.js';

/**
 * A sales order type managed by the users. Deletion is logical: `deletedAt` is
 * set and the row is hidden from every query, but kept in the table.
 */
export const salesOrderType = salesSchema.table(
  'sales_order_type',
  {
    // A code the users pick (no default): in the contract's body.
    id: varchar('id', { length: 5 }).primaryKey(),
    description: varchar('description', { length: 255 }).notNull(),
    active: boolean().default(true),
    createdAt: timestamp('created_at', { precision: 3, withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { precision: 3, withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
    deletedAt: timestamp('deleted_at', { precision: 3, withTimezone: true }),
    // Nullable so removing a user keeps the sales order types they touched.
    createdById: varchar('created_by_id', { length: 36 }).references(
      () => user.id,
      { onDelete: 'set null' },
    ),
    updatedById: varchar('updated_by_id', { length: 36 }).references(
      () => user.id,
      { onDelete: 'set null' },
    ),
  },
  (table) => [index('sales_order_type_deletedAt_idx').on(table.deletedAt)],
);

/**
 * The sales order type's description in a language other than the default
 * one (the type's own column). Replaced with the type; a language without a
 * row shows the default one.
 */
export const salesOrderTypeTranslation = salesSchema.table(
  'sales_order_type_translation',
  {
    salesOrderTypeId: varchar('sales_order_type_id', { length: 5 })
      .notNull()
      .references(() => salesOrderType.id, { onDelete: 'cascade' }),
    language: text('language', { enum: TRANSLATION_LANGUAGES }).notNull(),
    description: varchar('description', { length: 255 }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.salesOrderTypeId, table.language] })],
);

export const salesOrderTypeRelations = defineRelationsPart(
  { user, salesOrderType, salesOrderTypeTranslation },
  (r) => ({
    salesOrderTypeTranslation: {
      salesOrderType: r.one.salesOrderType({
        from: r.salesOrderTypeTranslation.salesOrderTypeId,
        to: r.salesOrderType.id,
        optional: false,
      }),
    },
    salesOrderType: {
      translations: r.many.salesOrderTypeTranslation({
        from: r.salesOrderType.id,
        to: r.salesOrderTypeTranslation.salesOrderTypeId,
      }),
      createdBy: r.one.user({
        from: r.salesOrderType.createdById,
        to: r.user.id,
        alias: 'salesOrderTypeCreatedBy',
      }),
      updatedBy: r.one.user({
        from: r.salesOrderType.updatedById,
        to: r.user.id,
        alias: 'salesOrderTypeUpdatedBy',
      }),
    },
  }),
);
