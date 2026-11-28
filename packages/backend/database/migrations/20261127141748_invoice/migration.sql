CREATE TABLE "sales"."invoice" (
	"id" serial PRIMARY KEY,
	"customer_id" integer NOT NULL,
	"sales_order_id" integer NOT NULL,
	"status" text,
	"due_at" date NOT NULL,
	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp(3) with time zone,
	"created_by_id" varchar(36),
	"updated_by_id" varchar(36)
);
--> statement-breakpoint
CREATE TABLE "sales"."invoice_item" (
	"invoice_id" integer NOT NULL,
	"position" integer NOT NULL,
	"product_id" integer NOT NULL,
	"quantity" numeric(18,6) NOT NULL,
	"uom_id" varchar(10),
	"price" numeric(14,2) NOT NULL
);
--> statement-breakpoint
CREATE INDEX "invoice_deletedAt_idx" ON "sales"."invoice" ("deleted_at");--> statement-breakpoint
CREATE INDEX "invoice_customerId_idx" ON "sales"."invoice" ("customer_id");--> statement-breakpoint
CREATE INDEX "invoice_salesOrderId_idx" ON "sales"."invoice" ("sales_order_id");--> statement-breakpoint
ALTER TABLE "sales"."invoice" ADD CONSTRAINT "invoice_customer_id_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "sales"."customer"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "sales"."invoice" ADD CONSTRAINT "invoice_sales_order_id_sales_order_id_fkey" FOREIGN KEY ("sales_order_id") REFERENCES "sales"."sales_order"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "sales"."invoice" ADD CONSTRAINT "invoice_created_by_id_user_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "auth"."user"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "sales"."invoice" ADD CONSTRAINT "invoice_updated_by_id_user_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "auth"."user"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "sales"."invoice_item" ADD CONSTRAINT "invoice_item_invoice_id_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "sales"."invoice"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "sales"."invoice_item" ADD CONSTRAINT "invoice_item_product_id_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "sales"."product"("id") ON DELETE CASCADE;