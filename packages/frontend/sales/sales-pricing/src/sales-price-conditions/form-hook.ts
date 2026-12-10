import { createAppFormHook } from "@dafne/frontend-forms/client";
import { CustomerSelectField } from "@dafne/frontend-customers/components/customer-select-field";
import { ProductSelectField } from "@dafne/frontend-products/components/product-select-field";
import { SalesOrderTypeSelectField } from "@dafne/frontend-sales-order-types/components/sales-order-type-select-field";

/** The sales price condition form's hook: a price condition's pickers, and the type's. */
export const useAppForm = createAppFormHook({
  CustomerSelectField,
  ProductSelectField,
  SalesOrderTypeSelectField,
});
