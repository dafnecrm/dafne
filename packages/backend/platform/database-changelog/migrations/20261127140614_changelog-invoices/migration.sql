-- Invoices get a partition of the change log of their own (docs/databases.md).
-- Written by the CLI (dafne g backend-changelog --partition): drizzle-kit
-- can't create partitions.
CREATE TABLE "changelog"."change_invoices" PARTITION OF "changelog"."change" FOR VALUES IN ('invoices');
