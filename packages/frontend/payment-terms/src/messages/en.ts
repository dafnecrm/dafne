/**
 * Payment term texts in English. The source of truth: it.ts must have the
 * same keys (PaymentTermsMessages), and the apps merge them under
 * `paymentTerms`.
 */
export const en = {
  all: "All payment terms",
  create: "Create payment term",
  deleteDescription: "The payment term will no longer be listed or editable.",
  editDescription: "Saving replaces the payment term's details.",
  editMeta: "Edit payment term",
  empty: {
    filtered: "No payment term where {filter}.",
    none: "Add your first payment term to get started.",
    title: "No payment terms found",
  },
  fields: {
    active: "Active",
    createdAt: "Added",
    days: "Days to due date",
    description: "Description",
    id: "Code",
  },
  loadingPaymentTerms: "Searching payment terms…",
  new: "New payment term",
  newDescription: "The payment term's details.",
  notFound: "This payment term no longer exists.",
  noPaymentTerms: "No payment terms found.",
  noun: "payment terms",
  paymentTermPlaceholder: "Choose a payment term…",
  sections: {
    details: "Details",
  },
  singular: "Payment term",
  title: "Payment terms",
};

/** The shape every language must have: same keys, any text. */
type Shape<T> = { [K in keyof T]: T[K] extends string ? string : Shape<T[K]> };
export type PaymentTermsMessages = Shape<typeof en>;

type Paths<T> = {
  [K in keyof T & string]: T[K] extends string ? K : `${K}.${Paths<T[K]>}`;
}[keyof T & string];

/** A full key of these texts, e.g. "paymentTerms.fields.days". */
export type PaymentTermsMessageKey = `paymentTerms.${Paths<PaymentTermsMessages>}`;
