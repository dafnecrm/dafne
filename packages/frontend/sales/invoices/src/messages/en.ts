/**
 * Invoice texts in English. The source of truth: it.ts must have the
 * same keys (InvoicesMessages), and the apps merge them under
 * `invoices`.
 */
export const en = {
  title: "Invoices",
  singular: "Invoice",
  new: "New invoice",
  all: "All invoices",
  noun: "invoices",
  create: "Create invoice",
  editMeta: "Edit invoice",
  newDescription: "The invoice's details.",
  editDescription: "Saving replaces the invoice's details.",
  empty: {
    title: "No invoices found",
    filtered: "No invoice where {filter}.",
    none: "Add your first invoice to get started.",
  },
  deleteDescription: "The invoice will no longer be listed or editable.",
  notFound: "This invoice no longer exists.",
  sections: {
    dates: "Dates",
    details: "Details",
    items: "Items"
  },
  fields: {
    createdAt: "Added",
    id: "Invoice ID",
    customerId: "Customer id",
    salesOrderId: "Sales order id",
    customer: "Customer",
    salesOrder: "Sales order",
    status: "Status",
    dueAt: "Due at",
    notes: 'Notes',
    paymentTermId: 'Payment term id',
    sentAt: 'Sent at',
    paidAt: 'Paid at',
    cancelledAt: 'Cancelled at',
  },
  items: {
    add: 'Add item'
  },
  sent: {
    action: "Mark as sent",
    confirm: "Send invoice",
    description: "The invoice will be marked as sent and will no longer be editable. The customer will be notified.",
    title: "Send invoice to customer?",
  },
  paid: {
    action: "Mark as paid",
    confirm: "Mark invoice as paid",
    description: "The invoice will be marked as paid.",
    title: "Mark invoice as paid?",
  },
  cancelled: {
    action: "Mark as cancelled",
    confirm: "Cancel invoice",
    description: "The invoice will be marked as cancelled and .",
    title: "Cancel invoice?",
  },
  status: {
    draft: "Draft",
    sent: "Sent",
    paid: "Paid",
    cancelled: "Cancelled",
  },
};

/** The shape every language must have: same keys, any text. */
type Shape<T> = { [K in keyof T]: T[K] extends string ? string : Shape<T[K]> };
export type InvoicesMessages = Shape<typeof en>;

type Paths<T> = {
  [K in keyof T & string]: T[K] extends string ? K : `${K}.${Paths<T[K]>}`;
}[keyof T & string];

/** A full key of these texts, e.g. "invoices.fields.id". */
export type InvoicesMessageKey = `invoices.${Paths<InvoicesMessages>}`;
