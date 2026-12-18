import { definePriceConditionsTable } from "@dafne/frontend-pricing/price-conditions";

/*
 * This app's configuration of @dafne/frontend-pricing: its tables (path,
 * links) and the fields it hides, one of each per resource, added by
 * `dafne g frontend-resource`. A hidden field, e.g.
 * `hiddenFields<CustomerDetail>(["assignedToId"])`, is left out of the
 * table, the detail and the form (<HiddenFields>).
 */

/** This app's price conditions table (@dafne/frontend-pricing/price-conditions), on /price-conditions. */
export const priceConditionsTable = definePriceConditionsTable({
  path: "/price-conditions",
});
