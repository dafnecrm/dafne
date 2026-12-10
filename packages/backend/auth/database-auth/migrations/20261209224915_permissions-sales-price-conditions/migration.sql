-- The sales price conditions permissions, to the group of all users: nothing changes until an admin says so.
INSERT INTO "auth"."user_group_permission" ("group_id", "app", "permission")
SELECT "id", 'sales', 'SalesPriceCondition.create' FROM "auth"."user_group" WHERE "all_users"
ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO "auth"."user_group_permission" ("group_id", "app", "permission")
SELECT "id", 'sales', 'SalesPriceCondition.update' FROM "auth"."user_group" WHERE "all_users"
ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO "auth"."user_group_permission" ("group_id", "app", "permission")
SELECT "id", 'sales', 'SalesPriceCondition.delete' FROM "auth"."user_group" WHERE "all_users"
ON CONFLICT DO NOTHING;
