ALTER TABLE "sales"."customer" ADD COLUMN "sales_rep_id" varchar(36);--> statement-breakpoint
CREATE INDEX "activity_assignedToId_idx" ON "sales"."activity" ("assigned_to_id");--> statement-breakpoint
CREATE INDEX "customer_salesRepId_idx" ON "sales"."customer" ("sales_rep_id");--> statement-breakpoint
ALTER TABLE "sales"."customer" ADD CONSTRAINT "customer_sales_rep_id_user_id_fkey" FOREIGN KEY ("sales_rep_id") REFERENCES "auth"."user"("id") ON DELETE SET NULL;