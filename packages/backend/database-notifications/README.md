# @dafne/backend-database-notifications

The `notifications` schema (`docs/databases.md`): `notifications.email`,
one row per email enqueued with `EmailsClient`
(`@dafne/backend-notifications`, its only writer), by key: its template,
status (`queued`, `sent`, `failed`), attempts, Resend's id and last error.
No addresses nor contents. `notifications.email_template`: the email
templates the admins set, each event's Resend template id by language (one
per event and language among those not deleted).

```sh
pnpm dafne db generate @dafne/backend-database-notifications --name <name>
pnpm dafne db migrate
```
