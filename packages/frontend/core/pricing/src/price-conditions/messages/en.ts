/**
 * Price condition texts in English. The source of truth: it.ts must have the
 * same keys (PriceConditionsMessages), and the apps merge them under
 * `priceConditions`.
 */
export const en = {
  title: "Price conditions",
  singular: "Price condition",
  new: "New price condition",
  all: "All price conditions",
  noun: "price conditions",
  create: "Create price condition",
  editMeta: "Edit price condition",
  newDescription: "A discount on the quotations and orders it matches.",
  editDescription: "Saving replaces the price condition's details.",
  empty: {
    title: "No price conditions found",
    filtered: "No price condition where {filter}.",
    none: "Add your first price condition to get started.",
  },
  deleteDescription:
    "The price condition will no longer be listed or editable.",
  notFound: "This price condition no longer exists.",
  sections: { details: "Details", quantity: "Quantity", validity: "Validity and scope" },
  fields: {
    createdAt: "Added",
    id: "Price condition ID",
    name: "Name",
    active: "Active",
    customerId: "Customer",
    productId: "Product",
    uomKind: "Kind of unit",
    minQuantityUomId: "Unit",
    priority: "Priority",
    discountPercent: "Discount %",
    validFrom: "Valid from",
    validTo: "Valid to",
    minQuantity: "Quantity over",
  },
  hints: {
    any: "Any",
  },
  uomKind: {
    weight: "Weight",
    volume: "Volume",
    length: "Length",
    area: "Area",
    count: "Count",
    time: "Time",
  },
};

/** The shape every language must have: same keys, any text. */
type Shape<T> = { [K in keyof T]: T[K] extends string ? string : Shape<T[K]> };
export type PriceConditionsMessages = Shape<typeof en>;

type Paths<T> = {
  [K in keyof T & string]: T[K] extends string ? K : `${K}.${Paths<T[K]>}`;
}[keyof T & string];

/** A full key of these texts, e.g. "priceConditions.fields.id". */
export type PriceConditionsMessageKey =
  `priceConditions.${Paths<PriceConditionsMessages>}`;
