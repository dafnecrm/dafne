ALTER TABLE "sales"."invoice" ADD COLUMN "paid_at" timestamp(3) with time zone;--> statement-breakpoint
ALTER TABLE "sales"."invoice" ADD COLUMN "cancelled_at" timestamp(3) with time zone;