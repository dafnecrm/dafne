-- The price conditions permissions, to the group of all users: nothing changes until an admin says so.
INSERT INTO "auth"."user_group_permission" ("group_id", "app", "permission")
SELECT "id", 'sales', 'PriceCondition.create' FROM "auth"."user_group" WHERE "all_users"
ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO "auth"."user_group_permission" ("group_id", "app", "permission")
SELECT "id", 'sales', 'PriceCondition.update' FROM "auth"."user_group" WHERE "all_users"
ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO "auth"."user_group_permission" ("group_id", "app", "permission")
SELECT "id", 'sales', 'PriceCondition.delete' FROM "auth"."user_group" WHERE "all_users"
ON CONFLICT DO NOTHING;
