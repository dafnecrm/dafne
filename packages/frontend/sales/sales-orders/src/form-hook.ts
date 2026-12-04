import { createAppFormHook } from "@dafne/frontend-forms/client";
import { CustomerSelectField } from "@dafne/frontend-customers/components/customer-select-field";
import { ProductSelectField } from "@dafne/frontend-products/components/product-select-field";
import { PaymentTermSelectField } from "@dafne/frontend-payment-terms/components/payment-term-select-field";
import { UserSelectField } from "@dafne/frontend-users/components/user-select-field";
import { SalesOrderTypeSelectField } from "@dafne/frontend-sales-order-types/components/sales-order-type-select-field";
import { QuotationSelectField } from "./components/quotation-select-field.tsx";

/** The sales order forms' hook: the generic fields plus the customer and product pickers. */
export const useAppForm = createAppFormHook({
  CustomerSelectField,
  ProductSelectField,
  SalesOrderTypeSelectField,
  PaymentTermSelectField,
  UserSelectField,
  QuotationSelectField,
});
