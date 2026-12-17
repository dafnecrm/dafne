import type { CustomerDetail } from "@dafne/contracts";
import { defineCustomersTable } from "@dafne/frontend-customers";
import { hiddenFields } from "@dafne/frontend-ui/lib/hidden-fields";

/*
 * This app's configuration of @dafne/frontend-customers: its tables (path,
 * links) and the fields it hides, one of each per resource, added by
 * `dafne g frontend-resource`. A hidden field, e.g.
 * `hiddenFields<CustomerDetail>(["assignedToId"])`, is left out of the
 * table, the detail and the form (<HiddenFields>).
 */

/** The customers fields this app doesn't show: the table, the detail and the form leave them out (<HiddenFields>). */
export const customersHiddenFields = hiddenFields<CustomerDetail>([]);

/** This app's customers table (@dafne/frontend-customers), on /customers. */
export const customersTable = defineCustomersTable({
  path: "/customers",
  hidden: customersHiddenFields,
});
