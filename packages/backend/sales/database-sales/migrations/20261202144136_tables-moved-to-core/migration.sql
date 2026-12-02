-- The tables every scenario shares moved to the core schema
-- (core/database-core, 20261202144054_move-tables-to-core), with their
-- rows, indexes and foreign keys: nothing to drop here. The snapshot next
-- to this file is drizzle-kit's view of sales without them, its foreign
-- keys now pointing to core.
--
-- Three foreign keys still had the names of before sales orders were
-- renamed (order, order_product): drizzle-kit knows them by the current
-- ones from now on.
ALTER TABLE "sales"."sales_order" RENAME CONSTRAINT "order_customer_id_customer_id_fkey" TO "sales_order_customer_id_customer_id_fkey";
--> statement-breakpoint
ALTER TABLE "sales"."sales_order" RENAME CONSTRAINT "sales_order_type_sales_order_type_id_fkey" TO "sales_order_typeId_sales_order_type_id_fkey";
--> statement-breakpoint
ALTER TABLE "sales"."sales_order_item" RENAME CONSTRAINT "order_product_product_id_product_id_fkey" TO "sales_order_item_product_id_product_id_fkey";
