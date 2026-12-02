-- The core schema: the data every scenario shares. Its tables were born in
-- sales (CLAUDE.md, "Database"): they move here as they are, with their
-- rows, columns, indexes, constraints, foreign keys and sequences. The
-- snapshot next to this file is drizzle-kit's view of them, so later
-- changes diff against it.
CREATE SCHEMA "core";
--> statement-breakpoint
ALTER TABLE "sales"."activity" SET SCHEMA "core";
--> statement-breakpoint
ALTER TABLE "sales"."assistant_action" SET SCHEMA "core";
--> statement-breakpoint
ALTER TABLE "sales"."assistant_agent" SET SCHEMA "core";
--> statement-breakpoint
ALTER TABLE "sales"."assistant_agent_group" SET SCHEMA "core";
--> statement-breakpoint
ALTER TABLE "sales"."assistant_conversation" SET SCHEMA "core";
--> statement-breakpoint
ALTER TABLE "sales"."assistant_message" SET SCHEMA "core";
--> statement-breakpoint
ALTER TABLE "sales"."assistant_model" SET SCHEMA "core";
--> statement-breakpoint
ALTER TABLE "sales"."assistant_provider" SET SCHEMA "core";
--> statement-breakpoint
ALTER TABLE "sales"."country" SET SCHEMA "core";
--> statement-breakpoint
ALTER TABLE "sales"."customer" SET SCHEMA "core";
--> statement-breakpoint
ALTER TABLE "sales"."customer_address" SET SCHEMA "core";
--> statement-breakpoint
ALTER TABLE "sales"."document_template" SET SCHEMA "core";
--> statement-breakpoint
ALTER TABLE "sales"."payment_term" SET SCHEMA "core";
--> statement-breakpoint
ALTER TABLE "sales"."payment_term_translation" SET SCHEMA "core";
--> statement-breakpoint
ALTER TABLE "sales"."product" SET SCHEMA "core";
--> statement-breakpoint
ALTER TABLE "sales"."product_translation" SET SCHEMA "core";
--> statement-breakpoint
ALTER TABLE "sales"."product_uom" SET SCHEMA "core";
--> statement-breakpoint
ALTER TABLE "sales"."sales_order_type" SET SCHEMA "core";
--> statement-breakpoint
ALTER TABLE "sales"."sales_order_type_translation" SET SCHEMA "core";
--> statement-breakpoint
ALTER TABLE "sales"."uom" SET SCHEMA "core";
--> statement-breakpoint
ALTER TABLE "sales"."uom_conversion" SET SCHEMA "core";
--> statement-breakpoint
ALTER TABLE "sales"."uom_translation" SET SCHEMA "core";
