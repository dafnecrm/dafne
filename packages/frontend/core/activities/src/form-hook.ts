import { createAppFormHook } from "@dafne/frontend-forms/client";
import { CustomerSelectField } from "@dafne/frontend-customers/components/customer-select-field";
import { UserSelectField } from "@dafne/frontend-users/components/user-select-field";

/** The sales order forms' hook: the generic fields plus the customer and product pickers. */
export const useAppForm = createAppFormHook({
  CustomerSelectField,
  UserSelectField,
});
