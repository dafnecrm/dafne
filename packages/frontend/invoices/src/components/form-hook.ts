import { createAppFormHook } from "@dafne/frontend-forms/client";
import { CustomerSelectField } from "@dafne/frontend-customers/components/customer-select-field";
import { SalesOrderSelectField } from '@dafne/frontend-sales-orders/components/sales-order-select-field'
import { PaymentTermSelectField } from '@dafne/frontend-payment-terms/components/payment-term-select-field'

/** The invoice forms' hook: the generic fields plus the customer, sales order and payment term pickers. */
export const useAppForm = createAppFormHook({
  CustomerSelectField,
  SalesOrderSelectField,
  PaymentTermSelectField,
});
