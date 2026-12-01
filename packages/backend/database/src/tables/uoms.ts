import { TRANSLATION_LANGUAGES } from '@dafne/contracts';
import { defineRelationsPart } from 'drizzle-orm';
import { index, primaryKey, timestamp, varchar, text } from 'drizzle-orm/pg-core';
import { user } from '../auth.js';
import { salesSchema } from './sales.js';

/**
 * A unit of measure (g, kg, l, pc…) managed by the users; the id is its
 * symbol. Every product has one, its base unit. Deletion is logical:
 * `deletedAt` is set and the row is hidden from every query, but kept in the
 * table.
 */
export const uom = salesSchema.table(
  'uom',
  {
    // The symbol the users pick (no default): in the contract's body.
    id: varchar('id', { length: 10 }).primaryKey(),
    name: varchar('name', { length: 100 }).notNull(),
    description: text('description'),
    kind: text('kind', {
      enum: ['weight', 'volume', 'length', 'area', 'count', 'time'],
    }).notNull(),
    createdAt: timestamp('created_at', { precision: 3, withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { precision: 3, withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
    deletedAt: timestamp('deleted_at', { precision: 3, withTimezone: true }),
    // Nullable so removing a user keeps the uoms they touched.
    createdById: varchar('created_by_id', { length: 36 }).references(
      () => user.id,
      { onDelete: 'set null' },
    ),
    updatedById: varchar('updated_by_id', { length: 36 }).references(
      () => user.id,
      { onDelete: 'set null' },
    ),
  },
  (table) => [index('uom_deletedAt_idx').on(table.deletedAt)],
);

/**
 * The unit's name and description in a language other than the default one
 * (the unit's own columns). Replaced with the unit; a language without a row
 * shows the default one.
 */
export const uomTranslation = salesSchema.table(
  'uom_translation',
  {
    uomId: varchar('uom_id', { length: 10 })
      .notNull()
      .references(() => uom.id, { onDelete: 'cascade' }),
    language: text('language', { enum: TRANSLATION_LANGUAGES }).notNull(),
    name: varchar('name', { length: 100 }).notNull(),
    description: text('description'),
  },
  (table) => [primaryKey({ columns: [table.uomId, table.language] })],
);

export const uomRelations = defineRelationsPart({ user, uom, uomTranslation }, (r) => ({
  uomTranslation: {
    uom: r.one.uom({
      from: r.uomTranslation.uomId,
      to: r.uom.id,
      optional: false,
    }),
  },
  uom: {
    translations: r.many.uomTranslation({
      from: r.uom.id,
      to: r.uomTranslation.uomId,
    }),
    createdBy: r.one.user({
      from: r.uom.createdById,
      to: r.user.id,
      alias: 'uomCreatedBy',
    }),
    updatedBy: r.one.user({
      from: r.uom.updatedById,
      to: r.user.id,
      alias: 'uomUpdatedBy',
    }),
  },
}));
