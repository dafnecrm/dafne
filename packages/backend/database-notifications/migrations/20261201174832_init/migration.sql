CREATE SCHEMA "notifications";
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
CREATE INDEX "email_status_queued_at_idx" ON "notifications"."email" ("status","queued_at");