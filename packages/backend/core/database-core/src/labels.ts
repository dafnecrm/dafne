import type { AnyPgColumn } from 'drizzle-orm/pg-core';
import { localized, type Translations } from '@dafne/backend-database';
import { paymentTermTranslation } from './tables/payment-terms.js';
import { productTranslation } from './tables/products.js';
import { salesOrderTypeTranslation } from './tables/sales-order-types.js';
import { uomTranslation } from './tables/uoms.js';


export const PRODUCT_TRANSLATIONS = {
  table: productTranslation,
  key: productTranslation.productId,
  language: productTranslation.language,
} satisfies Translations;

export const UOM_TRANSLATIONS = {
  table: uomTranslation,
  key: uomTranslation.uomId,
  language: uomTranslation.language,
} satisfies Translations;

export const PAYMENT_TERM_TRANSLATIONS = {
  table: paymentTermTranslation,
  key: paymentTermTranslation.paymentTermId,
  language: paymentTermTranslation.language,
} satisfies Translations;

export const SALES_ORDER_TYPE_TRANSLATIONS = {
  table: salesOrderTypeTranslation,
  key: salesOrderTypeTranslation.salesOrderTypeId,
  language: salesOrderTypeTranslation.language,
} satisfies Translations;

/*
 * The translatable labels, in `locale`: each takes the (aliased) table a
 * relational query hands to `extras`, e.g.
 * `extras: { name: productName(locale) }`, or an alias().
 */

type Named = { id: AnyPgColumn; name: AnyPgColumn };
type Described = { id: AnyPgColumn; description: AnyPgColumn };

export const productName = (locale: string) => (t: Named) =>
  localized(t.id, t.name, PRODUCT_TRANSLATIONS, productTranslation.name, locale);

export const productDescription = (locale: string) => (t: Described) =>
  localized<string | null>(t.id, t.description, PRODUCT_TRANSLATIONS, productTranslation.description, locale);

export const uomName = (locale: string) => (t: Named) =>
  localized(t.id, t.name, UOM_TRANSLATIONS, uomTranslation.name, locale);

export const uomDescription = (locale: string) => (t: Described) =>
  localized<string | null>(t.id, t.description, UOM_TRANSLATIONS, uomTranslation.description, locale);

export const paymentTermDescription = (locale: string) => (t: Described) =>
  localized(t.id, t.description, PAYMENT_TERM_TRANSLATIONS, paymentTermTranslation.description, locale);

export const salesOrderTypeDescription = (locale: string) => (t: Described) =>
  localized(t.id, t.description, SALES_ORDER_TYPE_TRANSLATIONS, salesOrderTypeTranslation.description, locale);

/** A unit as other records show it (UomSummary), its name in `locale`. */
export const uomSummary = (locale: string) =>
  ({ columns: { id: true }, extras: { name: uomName(locale) } }) as const;

/** A payment term as other records show it, its description in `locale`. */
export const paymentTermSummary = (locale: string) =>
  ({ columns: { id: true }, extras: { description: paymentTermDescription(locale) } }) as const;

/** A sales order type as other records show it, its description in `locale`. */
export const salesOrderTypeSummary = (locale: string) =>
  ({ columns: { id: true }, extras: { description: salesOrderTypeDescription(locale) } }) as const;

/**
 * The product of a document's item (order, quotation, invoice), its name
 * and its base unit's in `locale`.
 */
export const itemProduct = (locale: string) =>
  ({
    columns: { id: true, price: true },
    extras: { name: productName(locale) },
    with: { uom: uomSummary(locale) },
  }) as const;
