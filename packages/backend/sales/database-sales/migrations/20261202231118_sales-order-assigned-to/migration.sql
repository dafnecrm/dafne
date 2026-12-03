ALTER TABLE "sales"."sales_order" DROP CONSTRAINT "sales_order_assigned_to_id_user_id_fkey";--> statement-breakpoint
ALTER TABLE "sales"."sales_order" DROP COLUMN "assigned_to_id";