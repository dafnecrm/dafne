ALTER TABLE "core"."customer" RENAME COLUMN "sales_rep_id" TO "assigned_to_id";--> statement-breakpoint
ALTER INDEX "core"."customer_salesRepId_idx" RENAME TO "customer_assignedToId_idx";