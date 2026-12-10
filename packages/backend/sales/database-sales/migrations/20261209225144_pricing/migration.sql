CREATE TABLE "sales"."sales_price_condition" (
	"condition_id" integer PRIMARY KEY,
	"sales_order_type_id" varchar(5)
);
--> statement-breakpoint
-- Items priced before discounts: their list price is their price.
ALTER TABLE "sales"."quotation_item" ADD COLUMN "list_price" numeric(14,2);--> statement-breakpoint
UPDATE "sales"."quotation_item" SET "list_price" = "price";--> statement-breakpoint
ALTER TABLE "sales"."quotation_item" ALTER COLUMN "list_price" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "sales"."quotation_item" ADD COLUMN "discount_percent" numeric(5,2) DEFAULT '0' NOT NULL;--> statement-breakpoint
ALTER TABLE "sales"."quotation_item" ADD COLUMN "price_condition_id" integer;--> statement-breakpoint
-- Items priced before discounts: their list price is their price.
ALTER TABLE "sales"."sales_order_item" ADD COLUMN "list_price" numeric(14,2);--> statement-breakpoint
UPDATE "sales"."sales_order_item" SET "list_price" = "price";--> statement-breakpoint
ALTER TABLE "sales"."sales_order_item" ALTER COLUMN "list_price" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "sales"."sales_order_item" ADD COLUMN "discount_percent" numeric(5,2) DEFAULT '0' NOT NULL;--> statement-breakpoint
ALTER TABLE "sales"."sales_order_item" ADD COLUMN "price_condition_id" integer;--> statement-breakpoint
CREATE INDEX "quotation_item_priceConditionId_idx" ON "sales"."quotation_item" ("price_condition_id");--> statement-breakpoint
CREATE INDEX "sales_order_item_priceConditionId_idx" ON "sales"."sales_order_item" ("price_condition_id");--> statement-breakpoint
CREATE INDEX "sales_price_condition_salesOrderTypeId_idx" ON "sales"."sales_price_condition" ("sales_order_type_id");--> statement-breakpoint
ALTER TABLE "sales"."quotation_item" ADD CONSTRAINT "quotation_item_price_condition_id_price_condition_id_fkey" FOREIGN KEY ("price_condition_id") REFERENCES "core"."price_condition"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "sales"."sales_order_item" ADD CONSTRAINT "sales_order_item_price_condition_id_price_condition_id_fkey" FOREIGN KEY ("price_condition_id") REFERENCES "core"."price_condition"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "sales"."sales_price_condition" ADD CONSTRAINT "sales_price_condition_condition_id_price_condition_id_fkey" FOREIGN KEY ("condition_id") REFERENCES "core"."price_condition"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "sales"."sales_price_condition" ADD CONSTRAINT "sales_price_condition_type_fkey" FOREIGN KEY ("sales_order_type_id") REFERENCES "sales"."sales_order_type"("id") ON DELETE RESTRICT;