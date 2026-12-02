CREATE TABLE "sales"."payment_term_translation" (
	"payment_term_id" varchar(5),
	"language" text,
	"description" varchar(255) NOT NULL,
	CONSTRAINT "payment_term_translation_pkey" PRIMARY KEY("payment_term_id","language")
);
--> statement-breakpoint
CREATE TABLE "sales"."product_translation" (
	"product_id" integer,
	"language" text,
	"name" varchar(255) NOT NULL,
	"description" text,
	CONSTRAINT "product_translation_pkey" PRIMARY KEY("product_id","language")
);
--> statement-breakpoint
CREATE TABLE "sales"."sales_order_type_translation" (
	"sales_order_type_id" varchar(5),
	"language" text,
	"description" varchar(255) NOT NULL,
	CONSTRAINT "sales_order_type_translation_pkey" PRIMARY KEY("sales_order_type_id","language")
);
--> statement-breakpoint
CREATE TABLE "sales"."uom_translation" (
	"uom_id" varchar(10),
	"language" text,
	"name" varchar(100) NOT NULL,
	"description" text,
	CONSTRAINT "uom_translation_pkey" PRIMARY KEY("uom_id","language")
);
--> statement-breakpoint
ALTER TABLE "sales"."payment_term_translation" ADD CONSTRAINT "payment_term_translation_payment_term_id_payment_term_id_fkey" FOREIGN KEY ("payment_term_id") REFERENCES "sales"."payment_term"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "sales"."product_translation" ADD CONSTRAINT "product_translation_product_id_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "sales"."product"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "sales"."sales_order_type_translation" ADD CONSTRAINT "sales_order_type_translation_ch5k8L6cTUY6_fkey" FOREIGN KEY ("sales_order_type_id") REFERENCES "sales"."sales_order_type"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "sales"."uom_translation" ADD CONSTRAINT "uom_translation_uom_id_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "sales"."uom"("id") ON DELETE CASCADE;