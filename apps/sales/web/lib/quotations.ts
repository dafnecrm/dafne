import { defineQuotationsTable } from "@dafne/frontend-quotations";

/*
 * This app's configuration of @dafne/frontend-quotations: its tables (path,
 * links) and the fields it hides, one of each per resource, added by
 * `dafne g frontend-resource`. A hidden field, e.g.
 * `hiddenFields<CustomerDetail>(["assignedToId"])`, is left out of the
 * table, the detail and the form (<HiddenFields>).
 */

/** This app's quotations table (@dafne/frontend-quotations), on /quotations. */
export const quotationsTable = defineQuotationsTable({ path: "/quotations" });
