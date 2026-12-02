import type { AnyPgColumn } from 'drizzle-orm/pg-core';
import { localized, type Translations } from '@dafne/backend-database';
import { salesOrderTypeTranslation } from './tables/sales-order-types.js';

export const SALES_ORDER_TYPE_TRANSLATIONS = {
  table: salesOrderTypeTranslation,
  key: salesOrderTypeTranslation.salesOrderTypeId,
  language: salesOrderTypeTranslation.language,
} satisfies Translations;

type Described = { id: AnyPgColumn; description: AnyPgColumn };

export const salesOrderTypeDescription = (locale: string) => (t: Described) =>
  localized(t.id, t.description, SALES_ORDER_TYPE_TRANSLATIONS, salesOrderTypeTranslation.description, locale);

/** A sales order type as other records show it, its description in `locale`. */
export const salesOrderTypeSummary = (locale: string) =>
  ({ columns: { id: true }, extras: { description: salesOrderTypeDescription(locale) } }) as const;
