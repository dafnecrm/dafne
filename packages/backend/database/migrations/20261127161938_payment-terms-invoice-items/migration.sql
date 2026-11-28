CREATE TABLE "sales"."payment_term" (
	"id" varchar(5) PRIMARY KEY,
	"description" varchar(255) NOT NULL,
	"days" integer NOT NULL,
	"active" boolean DEFAULT true,
	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp(3) with time zone,
	"created_by_id" varchar(36),
	"updated_by_id" varchar(36)
);
--> statement-breakpoint
ALTER TABLE "sales"."customer" ADD COLUMN "payment_term_id" varchar(5);--> statement-breakpoint
ALTER TABLE "sales"."invoice_item" ADD COLUMN "base_quantity" numeric(18,6) NOT NULL;--> statement-breakpoint
ALTER TABLE "sales"."invoice_item" ADD PRIMARY KEY ("invoice_id","position");--> statement-breakpoint
ALTER TABLE "sales"."invoice" ALTER COLUMN "status" SET DEFAULT 'draft';--> statement-breakpoint
UPDATE "sales"."invoice" SET "status" = 'draft' WHERE "status" IS NULL;--> statement-breakpoint
ALTER TABLE "sales"."invoice" ALTER COLUMN "status" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "sales"."invoice_item" ALTER COLUMN "uom_id" SET NOT NULL;--> statement-breakpoint
CREATE INDEX "invoice_item_productId_idx" ON "sales"."invoice_item" ("product_id");--> statement-breakpoint
CREATE INDEX "invoice_item_uomId_idx" ON "sales"."invoice_item" ("uom_id");--> statement-breakpoint
CREATE INDEX "payment_term_deletedAt_idx" ON "sales"."payment_term" ("deleted_at");--> statement-breakpoint
ALTER TABLE "sales"."customer" ADD CONSTRAINT "customer_payment_term_id_payment_term_id_fkey" FOREIGN KEY ("payment_term_id") REFERENCES "sales"."payment_term"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "sales"."invoice_item" ADD CONSTRAINT "invoice_item_uom_id_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "sales"."uom"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "sales"."payment_term" ADD CONSTRAINT "payment_term_created_by_id_user_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "auth"."user"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "sales"."payment_term" ADD CONSTRAINT "payment_term_updated_by_id_user_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "auth"."user"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "sales"."invoice_item" DROP CONSTRAINT "invoice_item_product_id_product_id_fkey", ADD CONSTRAINT "invoice_item_product_id_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "sales"."product"("id") ON DELETE RESTRICT;