import { bigserial, index, integer, text, timestamp } from 'drizzle-orm/pg-core';
import { notificationsDb } from './notifications-db.ts';

export const EMAIL_STATUSES = ['queued', 'sent', 'failed'] as const;
export type EmailStatus = (typeof EMAIL_STATUSES)[number];

/**
 * An email enqueued with EmailsClient, one row per key: a key already here
 * is never queued again, so a task run twice sends nothing twice. No
 * addresses nor contents: the key, the template and the outcome.
 */
export const email = notificationsDb.table(
  'email',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    /** What the email is about, for good (e.g. `activities.reminder/42/2026-12-03T…`). */
    key: text('key').notNull().unique(),
    templateId: text('template_id').notNull(),
    status: text('status', { enum: EMAIL_STATUSES }).notNull().default('queued'),
    /** Sending attempts made so far. */
    attempts: integer('attempts').notNull().default(0),
    /** Resend's id of the email, once sent. */
    resendId: text('resend_id'),
    /** Why the last attempt failed (Resend's error, no addresses). */
    error: text('error'),
    queuedAt: timestamp('queued_at', { precision: 3, withTimezone: true }).defaultNow().notNull(),
    sentAt: timestamp('sent_at', { precision: 3, withTimezone: true }),
    failedAt: timestamp('failed_at', { precision: 3, withTimezone: true }),
  },
  (table) => [index('email_status_queued_at_idx').on(table.status, table.queuedAt)],
);
