import { defineCustomersTable } from "@dafne/frontend-customers";
import { customersHiddenFields } from "@/lib/hidden-fields";

/** This app's customers table (@dafne/frontend-customers), on /customers. */
export const customersTable = defineCustomersTable({
  path: "/customers",
  hidden: customersHiddenFields,
});
