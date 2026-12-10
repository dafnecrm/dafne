/**
 * Sales price condition texts in English. The source of truth: it.ts must have the
 * same keys (SalesPriceConditionsMessages), and the apps merge them under
 * `salesPriceConditions`.
 */
export const en = {
  title: "Sales price conditions",
  singular: "Sales price condition",
  new: "New sales price condition",
  all: "All sales price conditions",
  noun: "sales price conditions",
  create: "Create sales price condition",
  editMeta: "Edit sales price condition",
  newDescription:
    "A discount on the quotations and orders it matches, of a sales order type or any.",
  editDescription: "Saving replaces the sales price condition's details.",
  empty: {
    title: "No sales price conditions found",
    filtered: "No sales price condition where {filter}.",
    none: "Add your first sales price condition to get started.",
  },
  deleteDescription:
    "The sales price condition will no longer apply, be listed or be editable.",
  notFound: "This sales price condition no longer exists.",
  fields: {
    id: "Sales price condition ID",
    salesOrderTypeId: "Sales order type",
  },
};

/** The shape every language must have: same keys, any text. */
type Shape<T> = { [K in keyof T]: T[K] extends string ? string : Shape<T[K]> };
export type SalesPriceConditionsMessages = Shape<typeof en>;

type Paths<T> = {
  [K in keyof T & string]: T[K] extends string ? K : `${K}.${Paths<T[K]>}`;
}[keyof T & string];

/** A full key of these texts, e.g. "salesPriceConditions.fields.id". */
export type SalesPriceConditionsMessageKey =
  `salesPriceConditions.${Paths<SalesPriceConditionsMessages>}`;
