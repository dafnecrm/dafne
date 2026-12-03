ALTER TABLE "sales"."invoice" ADD COLUMN "sent_at" timestamp(3) with time zone;--> statement-breakpoint
ALTER TABLE "sales"."quotation" ADD COLUMN "sent_at" timestamp(3) with time zone;--> statement-breakpoint
ALTER TABLE "sales"."quotation" ALTER COLUMN "accepted_at" SET DATA TYPE timestamp(3) with time zone USING "accepted_at"::timestamp(3) with time zone;--> statement-breakpoint
ALTER TABLE "sales"."quotation" ALTER COLUMN "rejected_at" SET DATA TYPE timestamp(3) with time zone USING "rejected_at"::timestamp(3) with time zone;