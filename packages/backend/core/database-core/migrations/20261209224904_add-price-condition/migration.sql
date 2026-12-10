CREATE TABLE "core"."price_condition" (
	"id" serial PRIMARY KEY,
	"name" varchar(100) NOT NULL,
	"priority" integer NOT NULL,
	"discount_percent" numeric(5,2) NOT NULL,
	"valid_from" date,
	"valid_to" date,
	"active" boolean DEFAULT true NOT NULL,
	"customer_id" integer,
	"product_id" integer,
	"uom_kind" text,
	"min_quantity" numeric(18,6),
	"min_quantity_uom_id" varchar(10),
	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp(3) with time zone,
	"created_by_id" varchar(36),
	"updated_by_id" varchar(36),
	CONSTRAINT "price_condition_discount_range" CHECK ("discount_percent" > 0 and "discount_percent" <= 100),
	CONSTRAINT "price_condition_valid_range" CHECK ("valid_from" is null or "valid_to" is null or "valid_to" >= "valid_from"),
	CONSTRAINT "price_condition_min_quantity" CHECK (("min_quantity" is null) = ("min_quantity_uom_id" is null) and ("min_quantity" is null or "min_quantity" >= 0))
);
--> statement-breakpoint
CREATE INDEX "price_condition_deletedAt_idx" ON "core"."price_condition" ("deleted_at");--> statement-breakpoint
CREATE INDEX "price_condition_priority_idx" ON "core"."price_condition" ("priority");--> statement-breakpoint
CREATE INDEX "price_condition_customerId_idx" ON "core"."price_condition" ("customer_id");--> statement-breakpoint
CREATE INDEX "price_condition_productId_idx" ON "core"."price_condition" ("product_id");--> statement-breakpoint
CREATE INDEX "price_condition_minQuantityUomId_idx" ON "core"."price_condition" ("min_quantity_uom_id");--> statement-breakpoint
CREATE INDEX "price_condition_active_idx" ON "core"."price_condition" ("active","deleted_at");--> statement-breakpoint
ALTER TABLE "core"."price_condition" ADD CONSTRAINT "price_condition_customer_id_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "core"."customer"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "core"."price_condition" ADD CONSTRAINT "price_condition_product_id_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "core"."product"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "core"."price_condition" ADD CONSTRAINT "price_condition_min_quantity_uom_id_uom_id_fkey" FOREIGN KEY ("min_quantity_uom_id") REFERENCES "core"."uom"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "core"."price_condition" ADD CONSTRAINT "price_condition_created_by_id_user_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "auth"."user"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "core"."price_condition" ADD CONSTRAINT "price_condition_updated_by_id_user_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "auth"."user"("id") ON DELETE SET NULL;