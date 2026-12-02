CREATE SCHEMA "notifications";
--> statement-breakpoint
CREATE TABLE "notifications"."email_template" (
	"id" serial PRIMARY KEY,
	"event" text NOT NULL,
	"language" text NOT NULL,
	"resend_template_id" varchar(255) NOT NULL,
	"description" varchar(255),
	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp(3) with time zone,
	"created_by_id" varchar(36),
	"updated_by_id" varchar(36)
);
--> statement-breakpoint
CREATE TABLE "notifications"."email" (
	"id" bigserial PRIMARY KEY,
	"key" text NOT NULL UNIQUE,
	"template_id" text NOT NULL,
	"status" text DEFAULT 'queued' NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"resend_id" text,
	"error" text,
	"queued_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"sent_at" timestamp(3) with time zone,
	"failed_at" timestamp(3) with time zone
);
--> statement-breakpoint
CREATE INDEX "email_template_deleted_at_idx" ON "notifications"."email_template" ("deleted_at");--> statement-breakpoint
CREATE UNIQUE INDEX "email_template_event_language_uq" ON "notifications"."email_template" ("event","language") WHERE "deleted_at" is null;--> statement-breakpoint
CREATE INDEX "email_status_queued_at_idx" ON "notifications"."email" ("status","queued_at");--> statement-breakpoint
ALTER TABLE "notifications"."email_template" ADD CONSTRAINT "email_template_created_by_id_user_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "auth"."user"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "notifications"."email_template" ADD CONSTRAINT "email_template_updated_by_id_user_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "auth"."user"("id") ON DELETE SET NULL;