import { user } from '@dafne/backend-database-auth';
import { EMAIL_TEMPLATE_EVENTS, LANGUAGES } from '@dafne/contracts';
import { sql } from 'drizzle-orm';
import { index, serial, text, timestamp, uniqueIndex, varchar } from 'drizzle-orm/pg-core';
import { notificationsDb } from './notifications-db.ts';

/**
 * The Resend template of an event's emails in one language: subject and
 * body live in Resend, here only its id. One per (event, language) among
 * those not deleted; EmailTemplatesService.templateIdFor picks the
 * recipient's language, else the default one. Deletion is logical.
 */
export const emailTemplate = notificationsDb.table(
  'email_template',
  {
    id: serial('id').primaryKey(),
    event: text('event', { enum: EMAIL_TEMPLATE_EVENTS }).notNull(),
    language: text('language', { enum: LANGUAGES }).notNull(),
    resendTemplateId: varchar('resend_template_id', { length: 255 }).notNull(),
    description: varchar('description', { length: 255 }),
    createdAt: timestamp('created_at', { precision: 3, withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { precision: 3, withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
    deletedAt: timestamp('deleted_at', { precision: 3, withTimezone: true }),
    // Nullable so removing a user keeps the email templates they touched.
    createdById: varchar('created_by_id', { length: 36 }).references(() => user.id, {
      onDelete: 'set null',
    }),
    updatedById: varchar('updated_by_id', { length: 36 }).references(() => user.id, {
      onDelete: 'set null',
    }),
  },
  (table) => [
    index('email_template_deleted_at_idx').on(table.deletedAt),
    uniqueIndex('email_template_event_language_uq')
      .on(table.event, table.language)
      .where(sql`${table.deletedAt} is null`),
  ],
);
