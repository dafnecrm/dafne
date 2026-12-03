CREATE SCHEMA "auth";
--> statement-breakpoint
CREATE TABLE "auth"."account" (
	"id" text PRIMARY KEY,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" text NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp with time zone,
	"refresh_token_expires_at" timestamp with time zone,
	"scope" text,
	"password" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "auth"."session" (
	"id" text PRIMARY KEY,
	"expires_at" timestamp with time zone NOT NULL,
	"token" text NOT NULL UNIQUE,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"user_id" text NOT NULL,
	"impersonated_by" text
);
--> statement-breakpoint
CREATE TABLE "auth"."user" (
	"id" text PRIMARY KEY,
	"name" text NOT NULL,
	"email" text NOT NULL UNIQUE,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"role" text,
	"banned" boolean DEFAULT false,
	"ban_reason" text,
	"ban_expires" timestamp with time zone,
	"firstname" text NOT NULL,
	"lastname" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "auth"."verification" (
	"id" text PRIMARY KEY,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "auth"."app_access" (
	"id" text PRIMARY KEY,
	"user_id" text NOT NULL,
	"app" text NOT NULL,
	"role" text DEFAULT 'user' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "app_access_user_app_unique" UNIQUE("user_id","app")
);
--> statement-breakpoint
CREATE TABLE "auth"."user_group" (
	"id" serial PRIMARY KEY,
	"name" varchar(100) NOT NULL UNIQUE,
	"description" text,
	"all_users" boolean DEFAULT false NOT NULL,
	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp(3) with time zone,
	"created_by_id" varchar(36),
	"updated_by_id" varchar(36)
);
--> statement-breakpoint
CREATE TABLE "auth"."user_group_member" (
	"group_id" integer,
	"user_id" varchar(36),
	CONSTRAINT "user_group_member_pkey" PRIMARY KEY("group_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "auth"."user_group_permission" (
	"group_id" integer,
	"app" varchar(50),
	"permission" varchar(100),
	CONSTRAINT "user_group_permission_pkey" PRIMARY KEY("group_id","app","permission")
);
--> statement-breakpoint
CREATE INDEX "account_userId_idx" ON "auth"."account" ("user_id");--> statement-breakpoint
CREATE INDEX "session_userId_idx" ON "auth"."session" ("user_id");--> statement-breakpoint
CREATE INDEX "verification_identifier_idx" ON "auth"."verification" ("identifier");--> statement-breakpoint
CREATE INDEX "app_access_user_id_idx" ON "auth"."app_access" ("user_id");--> statement-breakpoint
CREATE INDEX "user_group_deletedAt_idx" ON "auth"."user_group" ("deleted_at");--> statement-breakpoint
CREATE INDEX "user_group_member_userId_idx" ON "auth"."user_group_member" ("user_id");--> statement-breakpoint
ALTER TABLE "auth"."account" ADD CONSTRAINT "account_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "auth"."session" ADD CONSTRAINT "session_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "auth"."app_access" ADD CONSTRAINT "app_access_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "auth"."user_group" ADD CONSTRAINT "user_group_created_by_id_user_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "auth"."user"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "auth"."user_group" ADD CONSTRAINT "user_group_updated_by_id_user_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "auth"."user"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "auth"."user_group_member" ADD CONSTRAINT "user_group_member_group_id_user_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "auth"."user_group"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "auth"."user_group_member" ADD CONSTRAINT "user_group_member_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "auth"."user_group_permission" ADD CONSTRAINT "user_group_permission_group_id_user_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "auth"."user_group"("id") ON DELETE CASCADE;--> statement-breakpoint
-- Seed: the group every user belongs to, and its permissions in the sales app.
INSERT INTO auth.user_group (id, name, description, all_users) VALUES
  (1, 'Tutti gli utenti', 'Vale per ogni utente dell''app: i suoi permessi sono quelli di tutti.', true);
--> statement-breakpoint
INSERT INTO auth.user_group_permission (group_id, app, permission) VALUES
  (1, 'sales', 'Customer.create'),
  (1, 'sales', 'Customer.update'),
  (1, 'sales', 'Customer.delete'),
  (1, 'sales', 'Activity.create'),
  (1, 'sales', 'Activity.update'),
  (1, 'sales', 'Activity.delete'),
  (1, 'sales', 'Product.create'),
  (1, 'sales', 'Product.update'),
  (1, 'sales', 'Product.delete'),
  (1, 'sales', 'SalesOrder.create'),
  (1, 'sales', 'SalesOrder.update'),
  (1, 'sales', 'SalesOrder.delete'),
  (1, 'sales', 'SalesOrder.changeStatus'),
  (1, 'sales', 'Uom.create'),
  (1, 'sales', 'Uom.update'),
  (1, 'sales', 'Uom.delete'),
  (1, 'sales', 'UomConversion.create'),
  (1, 'sales', 'UomConversion.update'),
  (1, 'sales', 'UomConversion.delete'),
  (1, 'sales', 'Quotation.create'),
  (1, 'sales', 'Quotation.update'),
  (1, 'sales', 'Quotation.delete'),
  (1, 'sales', 'Quotation.changeStatus'),
  (1, 'sales', 'Activity.changeStatus'),
  (1, 'sales', 'Invoice.create'),
  (1, 'sales', 'Invoice.update'),
  (1, 'sales', 'Invoice.delete'),
  (1, 'sales', 'Invoice.changeStatus');
--> statement-breakpoint
SELECT setval('auth.user_group_id_seq', (SELECT max(id) FROM auth.user_group));
