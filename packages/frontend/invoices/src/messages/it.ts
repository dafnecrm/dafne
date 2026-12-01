import type { InvoicesMessages } from "./en.ts";

/** Invoice texts in Italian: same keys as en.ts, checked by the type. */
export const it: InvoicesMessages = {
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
    details: "Details",
    items: "Items"
  },
  fields: {
    createdAt: "Added",
    id: "Invoice ID",
    customerId: "Customer id",
    salesOrderId: "Sales order id",
    customer: "Cliente",
    salesOrder: "Ordine di vendita",
    status: "Status",
    dueAt: "Due at",
    notes: "Notes",
    paymentTermId: "Payment term id",
  },
  status: {
    draft: "Draft",
    sent: "Sent",
    paid: "Paid",
    cancelled: "Cancelled",
  },
  items: {
    add: 'Aggiungi'
  }
};
