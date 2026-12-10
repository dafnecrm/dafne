# Sales documents

The sales app produces the PDFs of its quotations, sales orders and
invoices with the [documents](documents.md) platform: Word templates its
admins upload, filled and converted by Gotenberg.

## Its resources

| Resource (`/documents/:resource/:id/pdf`) | Source | Lib | Language |
| ----------------------------------------- | ------ | --- | -------- |
| `quotation`  | `QuotationDocumentSource` (`quotation.document.ts`)   | `@dafne/backend-quotations`   | the customer's |
| `salesOrder` | `SalesOrderDocumentSource` (`sales-order.document.ts`) | `@dafne/backend-sales-orders` | the customer's |
| `invoice`    | `InvoiceDocumentSource` (`invoice.document.ts`)       | `@dafne/backend-invoices`     | the customer's |

Each reuses its resource's `get`, so a record out of the user's
[data scope](sales-data-scope.md) is a 404 here too. A customer without a
language gets the user's (`Accept-Language`).

The quotation's and the invoice's PDFs are also attached to the email
sent to the customer when they go to sent
([Sales notifications](sales-notifications.md#sending-a-quotation-or-an-invoice)).

## In the apps

- `apps/sales-api` imports `DocumentsModule`; it needs `GOTENBERG_URL`.
- `apps/sales-web` has the templates' pages (`app/[locale]/(app)/document-templates`,
  with `@dafne/frontend-documents`' components) and the route handlers
  that relay the files (`app/[locale]/api/documents/[resource]/[id]/pdf`,
  `api/document-templates/[id]/file|preview`).
- The `DocumentTemplate.*` permissions are left out of the sales
  all-users group's seed (`NOT_SEEDED` in
  `packages/backend/sales/database-sales/src/permission-seed.spec.ts`).
