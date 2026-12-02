CREATE TABLE "auth"."user_group_permission" (
	"group_id" integer,
	"app" varchar(50),
	"permission" varchar(100),
	CONSTRAINT "user_group_permission_pkey" PRIMARY KEY("group_id","app","permission")
);
--> statement-breakpoint
ALTER TABLE "auth"."user_group_permission" ADD CONSTRAINT "user_group_permission_group_id_user_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "auth"."user_group"("id") ON DELETE CASCADE;
--> statement-breakpoint
-- The groups' permissions were each app's own table until now
-- (sales.user_group_permission): they come here, as the sales app's. The
-- sales migration after this one drops the old table.
INSERT INTO "auth"."user_group_permission" ("group_id", "app", "permission")
SELECT "group_id", 'sales', "permission" FROM "sales"."user_group_permission";
