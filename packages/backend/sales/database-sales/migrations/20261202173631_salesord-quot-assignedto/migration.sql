ALTER TABLE "sales"."quotation" ADD COLUMN "assigned_to_id" varchar(36);--> statement-breakpoint
ALTER TABLE "sales"."sales_order" ADD COLUMN "assigned_to_id" varchar(36);--> statement-breakpoint
ALTER TABLE "sales"."quotation" ADD CONSTRAINT "quotation_assigned_to_id_user_id_fkey" FOREIGN KEY ("assigned_to_id") REFERENCES "auth"."user"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "sales"."sales_order" ADD CONSTRAINT "sales_order_assigned_to_id_user_id_fkey" FOREIGN KEY ("assigned_to_id") REFERENCES "auth"."user"("id") ON DELETE SET NULL;
