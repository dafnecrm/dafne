import { defineSalesPriceConditionsTable } from "@dafne/frontend-sales-pricing/sales-price-conditions";

/*
 * This app's configuration of @dafne/frontend-sales-pricing: its tables (path,
 * links) and the fields it hides, one of each per resource, added by
 * `dafne g frontend-resource`. A hidden field, e.g.
 * `hiddenFields<CustomerDetail>(["assignedToId"])`, is left out of the
 * table, the detail and the form (<HiddenFields>).
 */

/** This app's sales price conditions table (@dafne/frontend-sales-pricing/sales-price-conditions), on /sales-price-conditions. */
export const salesPriceConditionsTable = defineSalesPriceConditionsTable({
  path: "/sales-price-conditions",
});
