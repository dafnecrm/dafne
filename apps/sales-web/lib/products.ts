import { defineProductsTable } from "@dafne/frontend-products";
import { defineUomConversionsTable } from "@dafne/frontend-products/uom-conversions";
import { defineUomsTable } from "@dafne/frontend-products/uoms";

/*
 * This app's configuration of @dafne/frontend-products: its tables (path,
 * links) and the fields it hides, one of each per resource, added by
 * `dafne g frontend-resource`. A hidden field, e.g.
 * `hiddenFields<CustomerDetail>(["assignedToId"])`, is left out of the
 * table, the detail and the form (<HiddenFields>).
 */

/** This app's products table (@dafne/frontend-products), on /products. */
export const productsTable = defineProductsTable({ path: "/products" });

/** This app's uom conversions table (@dafne/frontend-products/uom-conversions), on /uom-conversions. */
export const uomConversionsTable = defineUomConversionsTable({
  path: "/uom-conversions",
});

/** This app's uoms table (@dafne/frontend-products/uoms), on /uoms. */
export const uomsTable = defineUomsTable({ path: "/uoms" });
