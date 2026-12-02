ALTER TABLE "sales"."sales_order" ALTER COLUMN "completed_at" SET DATA TYPE date USING "completed_at"::date;--> statement-breakpoint
ALTER TABLE "sales"."sales_order" ALTER COLUMN "completed_at" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "sales"."sales_order" ALTER COLUMN "completed_at" DROP NOT NULL;