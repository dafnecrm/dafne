import { defineRelationsPart } from 'drizzle-orm';
import {
  index,
  timestamp,
  varchar,
  integer,
  boolean,
} from 'drizzle-orm/pg-core';
import { user } from '../auth.js';
import { salesSchema } from './sales.js';

/**
 * A payment term managed by the users. Deletion is logical: `deletedAt` is
 * set and the row is hidden from every query, but kept in the table.
 */
export const paymentTerm = salesSchema.table(
  'payment_term',
  {
    id: varchar('id', { length: 5 }).primaryKey(),
    description: varchar('description', { length: 255 }).notNull(),
    days: integer('days').notNull(),
    active: boolean('active').default(true),
    createdAt: timestamp('created_at', { precision: 3, withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { precision: 3, withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
    deletedAt: timestamp('deleted_at', { precision: 3, withTimezone: true }),
    // Nullable so removing a user keeps the payment terms they touched.
    createdById: varchar('created_by_id', { length: 36 }).references(
      () => user.id,
      { onDelete: 'set null' },
    ),
    updatedById: varchar('updated_by_id', { length: 36 }).references(
      () => user.id,
      { onDelete: 'set null' },
    ),
  },
  (table) => [index('payment_term_deletedAt_idx').on(table.deletedAt)],
);

export const paymentTermRelations = defineRelationsPart(
  { user, paymentTerm },
  (r) => ({
    paymentTerm: {
      createdBy: r.one.user({
        from: r.paymentTerm.createdById,
        to: r.user.id,
        alias: 'paymentTermCreatedBy',
      }),
      updatedBy: r.one.user({
        from: r.paymentTerm.updatedById,
        to: r.user.id,
        alias: 'paymentTermUpdatedBy',
      }),
    },
  }),
);
