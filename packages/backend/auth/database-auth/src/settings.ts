import { jsonb, text, timestamp } from 'drizzle-orm/pg-core';
import { authDb } from './auth-db.ts';
import { user } from './better-auth.ts';

/**
 * Settings of the sign-in that admins change from the app, one row per
 * group of settings (`key`, e.g. "security": SecuritySettingsBody of
 * @dafne/contracts). A missing row means the defaults.
 */
export const setting = authDb.table('setting', {
  key: text('key').primaryKey(),
  value: jsonb('value').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  updatedBy: text('updated_by').references(() => user.id, { onDelete: 'set null' }),
});
