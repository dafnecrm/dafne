CREATE SCHEMA "sales";
--> statement-breakpoint
CREATE TABLE "sales"."invoice" (
	"id" serial PRIMARY KEY,
	"customer_id" integer NOT NULL,
	"sales_order_id" integer NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"payment_term_id" varchar(5),
	"due_at" date NOT NULL,
	"notes" text,
	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp(3) with time zone,
	"created_by_id" varchar(36),
	"updated_by_id" varchar(36)
);
--> statement-breakpoint
CREATE TABLE "sales"."invoice_item" (
	"invoice_id" integer,
	"position" integer,
	"product_id" integer NOT NULL,
	"quantity" numeric(18,6) NOT NULL,
	"uom_id" varchar(10) NOT NULL,
	"price" numeric(14,2) NOT NULL,
	CONSTRAINT "invoice_item_pkey" PRIMARY KEY("invoice_id","position")
);
--> statement-breakpoint
CREATE TABLE "sales"."quotation" (
	"id" serial PRIMARY KEY,
	"status" text DEFAULT 'draft' NOT NULL,
	"notes" text,
	"customer_id" integer NOT NULL,
	"type_id" varchar(5) NOT NULL,
	"valid_until" date NOT NULL,
	"accepted_at" date,
	"rejected_at" date,
	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp(3) with time zone,
	"created_by_id" varchar(36),
	"updated_by_id" varchar(36)
);
--> statement-breakpoint
CREATE TABLE "sales"."quotation_item" (
	"quotation_id" integer,
	"product_id" integer NOT NULL,
	"quantity" numeric(18,6) NOT NULL,
	"uom_id" varchar(10) NOT NULL,
	"base_quantity" numeric(18,6) NOT NULL,
	"price" numeric(14,2) NOT NULL,
	"position" integer,
	CONSTRAINT "quotation_item_pkey" PRIMARY KEY("quotation_id","position")
);
--> statement-breakpoint
CREATE TABLE "sales"."sales_order_type" (
	"id" varchar(5) PRIMARY KEY,
	"description" varchar(255) NOT NULL,
	"active" boolean DEFAULT true,
	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp(3) with time zone,
	"created_by_id" varchar(36),
	"updated_by_id" varchar(36)
);
--> statement-breakpoint
CREATE TABLE "sales"."sales_order_type_translation" (
	"sales_order_type_id" varchar(5),
	"language" text,
	"description" varchar(255) NOT NULL,
	CONSTRAINT "sales_order_type_translation_pkey" PRIMARY KEY("sales_order_type_id","language")
);
--> statement-breakpoint
CREATE TABLE "sales"."sales_order" (
	"id" serial PRIMARY KEY,
	"status" text DEFAULT 'draft' NOT NULL,
	"notes" text,
	"customer_id" integer NOT NULL,
	"typeId" varchar(5) NOT NULL,
	"quotation_id" integer,
	"completed_at" date,
	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp(3) with time zone,
	"created_by_id" varchar(36),
	"updated_by_id" varchar(36)
);
--> statement-breakpoint
CREATE TABLE "sales"."sales_order_item" (
	"order_id" integer,
	"product_id" integer NOT NULL,
	"quantity" numeric(18,6) NOT NULL,
	"uom_id" varchar(10) NOT NULL,
	"base_quantity" numeric(18,6) NOT NULL,
	"price" numeric(14,2) NOT NULL,
	"position" integer,
	CONSTRAINT "sales_order_item_pkey" PRIMARY KEY("order_id","position")
);
--> statement-breakpoint
CREATE INDEX "invoice_deletedAt_idx" ON "sales"."invoice" ("deleted_at");--> statement-breakpoint
CREATE INDEX "invoice_customerId_idx" ON "sales"."invoice" ("customer_id");--> statement-breakpoint
CREATE INDEX "invoice_salesOrderId_idx" ON "sales"."invoice" ("sales_order_id");--> statement-breakpoint
CREATE INDEX "invoice_item_productId_idx" ON "sales"."invoice_item" ("product_id");--> statement-breakpoint
CREATE INDEX "invoice_item_uomId_idx" ON "sales"."invoice_item" ("uom_id");--> statement-breakpoint
CREATE INDEX "quotation_deletedAt_idx" ON "sales"."quotation" ("deleted_at");--> statement-breakpoint
CREATE INDEX "quotation_customerId_idx" ON "sales"."quotation" ("customer_id");--> statement-breakpoint
CREATE INDEX "quotation_typeId_idx" ON "sales"."quotation" ("type_id");--> statement-breakpoint
CREATE INDEX "quotation_item_productId_idx" ON "sales"."quotation_item" ("product_id");--> statement-breakpoint
CREATE INDEX "quotation_item_uomId_idx" ON "sales"."quotation_item" ("uom_id");--> statement-breakpoint
CREATE INDEX "sales_order_type_deletedAt_idx" ON "sales"."sales_order_type" ("deleted_at");--> statement-breakpoint
CREATE INDEX "sales_order_deletedAt_idx" ON "sales"."sales_order" ("deleted_at");--> statement-breakpoint
CREATE INDEX "sales_order_customerId_idx" ON "sales"."sales_order" ("customer_id");--> statement-breakpoint
CREATE UNIQUE INDEX "sales_order_quotationId_idx" ON "sales"."sales_order" ("quotation_id");--> statement-breakpoint
CREATE INDEX "sales_order_item_productId_idx" ON "sales"."sales_order_item" ("product_id");--> statement-breakpoint
CREATE INDEX "sales_order_item_uomId_idx" ON "sales"."sales_order_item" ("uom_id");--> statement-breakpoint
ALTER TABLE "sales"."invoice" ADD CONSTRAINT "invoice_customer_id_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "core"."customer"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "sales"."invoice" ADD CONSTRAINT "invoice_sales_order_id_sales_order_id_fkey" FOREIGN KEY ("sales_order_id") REFERENCES "sales"."sales_order"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "sales"."invoice" ADD CONSTRAINT "invoice_payment_term_id_payment_term_id_fkey" FOREIGN KEY ("payment_term_id") REFERENCES "core"."payment_term"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "sales"."invoice" ADD CONSTRAINT "invoice_created_by_id_user_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "auth"."user"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "sales"."invoice" ADD CONSTRAINT "invoice_updated_by_id_user_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "auth"."user"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "sales"."invoice_item" ADD CONSTRAINT "invoice_item_invoice_id_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "sales"."invoice"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "sales"."invoice_item" ADD CONSTRAINT "invoice_item_product_id_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "core"."product"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "sales"."invoice_item" ADD CONSTRAINT "invoice_item_uom_id_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "core"."uom"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "sales"."quotation" ADD CONSTRAINT "quotation_customer_id_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "core"."customer"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "sales"."quotation" ADD CONSTRAINT "quotation_type_id_sales_order_type_id_fkey" FOREIGN KEY ("type_id") REFERENCES "sales"."sales_order_type"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "sales"."quotation" ADD CONSTRAINT "quotation_created_by_id_user_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "auth"."user"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "sales"."quotation" ADD CONSTRAINT "quotation_updated_by_id_user_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "auth"."user"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "sales"."quotation_item" ADD CONSTRAINT "quotation_item_quotation_id_quotation_id_fkey" FOREIGN KEY ("quotation_id") REFERENCES "sales"."quotation"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "sales"."quotation_item" ADD CONSTRAINT "quotation_item_product_id_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "core"."product"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "sales"."quotation_item" ADD CONSTRAINT "quotation_item_uom_id_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "core"."uom"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "sales"."sales_order_type" ADD CONSTRAINT "sales_order_type_created_by_id_user_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "auth"."user"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "sales"."sales_order_type" ADD CONSTRAINT "sales_order_type_updated_by_id_user_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "auth"."user"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "sales"."sales_order_type_translation" ADD CONSTRAINT "sales_order_type_translation_ch5k8L6cTUY6_fkey" FOREIGN KEY ("sales_order_type_id") REFERENCES "sales"."sales_order_type"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "sales"."sales_order" ADD CONSTRAINT "sales_order_customer_id_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "core"."customer"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "sales"."sales_order" ADD CONSTRAINT "sales_order_typeId_sales_order_type_id_fkey" FOREIGN KEY ("typeId") REFERENCES "sales"."sales_order_type"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "sales"."sales_order" ADD CONSTRAINT "sales_order_quotation_id_quotation_id_fkey" FOREIGN KEY ("quotation_id") REFERENCES "sales"."quotation"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "sales"."sales_order" ADD CONSTRAINT "sales_order_created_by_id_user_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "auth"."user"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "sales"."sales_order" ADD CONSTRAINT "sales_order_updated_by_id_user_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "auth"."user"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "sales"."sales_order_item" ADD CONSTRAINT "sales_order_item_order_id_sales_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "sales"."sales_order"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "sales"."sales_order_item" ADD CONSTRAINT "sales_order_item_product_id_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "core"."product"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "sales"."sales_order_item" ADD CONSTRAINT "sales_order_item_uom_id_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "core"."uom"("id") ON DELETE RESTRICT;--> statement-breakpoint
-- Seed: the default sales order type.
INSERT INTO sales.sales_order_type (id, description, active) VALUES
  ('00001', 'Default sales order type', true);
