# Sales data scope

The sales app applies the [data scope](auth-data-scope.md) to its
sales reps: `OWN_DATA_ROLES` is `salesrep`, so a user with that role and no
admin role sees only their own sales records. Back-office staff
(`backoffice`) and admins see them all. Reference data (products, units,
countries, payment terms, order types, templates) is never scoped.

| Records | Visible to a sales rep when |
| --- | --- |
| customers | they created it, or are its sales rep (`customer.assigned_to_id`) |
| quotations, sales orders, invoices | they created it, or its customer is visible |
| activities | they created it, or it's assigned to them |

- The conditions are `visibleCustomer`, `visibleViaCustomer` and
  `visibleActivity` (`scope.ts` of `@dafne/backend-database-core`,
  re-exported by `@dafne/backend-database-sales`). The dashboard's
  figures (`@dafne/backend-dashboard`) use them too.
- A quotation, order or invoice can only be saved for a visible customer
  (`seesCustomer`, 400). A sales rep's new customer gets them as its sales
  rep; a customer's sales rep must have the `salesrep` role.
- **A new sales resource** applies the same conditions in its service.
