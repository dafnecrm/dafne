ALTER TABLE "core"."activity" ADD COLUMN "customerId" integer;--> statement-breakpoint
CREATE INDEX "activity_customerId_idx" ON "core"."activity" ("customerId");--> statement-breakpoint
ALTER TABLE "core"."activity" ADD CONSTRAINT "activity_customerId_customer_id_fkey" FOREIGN KEY ("customerId") REFERENCES "core"."customer"("id") ON DELETE SET NULL;