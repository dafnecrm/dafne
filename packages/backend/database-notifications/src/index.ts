/*
 * The notifications schema: the emails sent through the emails' queue.
 * Written only through @dafne/backend-notifications.
 */
export { NOTIFICATIONS_SCHEMA, notificationsDb } from './tables/notifications-db.ts';
export { EMAIL_STATUSES, type EmailStatus, email } from './tables/emails.ts';
