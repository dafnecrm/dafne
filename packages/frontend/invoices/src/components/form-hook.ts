import { createAppFormHook } from "@dafne/frontend-forms/client";
import { CustomerSelectField } from "@dafne/frontend-customers/components/customer-select-field";
import { SalesOrderSelectField } from '@dafne/frontend-sales-orders/components/sales-order-select-field'

/** The sales order forms' hook: the generic fields plus the customer and product pickers. */
export const useAppForm = createAppFormHook({
  CustomerSelectField,
  SalesOrderSelectField
});
