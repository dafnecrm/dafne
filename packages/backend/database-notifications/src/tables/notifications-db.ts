import { pgSchema } from 'drizzle-orm/pg-core';

/** The notifications' schema: fixed name, the same in every environment (CLAUDE.md). */
export const NOTIFICATIONS_SCHEMA = 'notifications';

// Exported from tables/: drizzle-kit writes the schema's CREATE SCHEMA.
/** Its tables are always named with the schema ("notifications"."email"). */
export const notificationsDb = pgSchema(NOTIFICATIONS_SCHEMA);
