import { definePaymentTermsTable } from "@dafne/frontend-payment-terms";

/*
 * This app's configuration of @dafne/frontend-payment-terms: its tables (path,
 * links) and the fields it hides, one of each per resource, added by
 * `dafne g frontend-resource`. A hidden field, e.g.
 * `hiddenFields<CustomerDetail>(["assignedToId"])`, is left out of the
 * table, the detail and the form (<HiddenFields>).
 */

/** This app's payment terms table (@dafne/frontend-payment-terms), on /payment-terms. */
export const paymentTermsTable = definePaymentTermsTable({
  path: "/payment-terms",
});
