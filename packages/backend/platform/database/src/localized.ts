import { DEFAULT_LANGUAGE } from '@dafne/contracts';
import { and, eq, sql, type SQL } from 'drizzle-orm';
import type { AnyPgColumn, PgTable } from 'drizzle-orm/pg-core';

/*
 * Translated labels (docs/databases.md): a record's own columns hold the
 * default language, a `<record>_translation` child table the others. The
 * tables' own helpers (productName, uomSummary…) are in their schema
 * package (@dafne/backend-database-core).
 */

/**
 * A table of translations (`<record>_translation`): a row per record and
 * language other than the default one, whose text the record's own columns
 * hold.
 */
export interface Translations<T extends PgTable = PgTable> {
  table: T;
  /** The column that points at the record. */
  key: AnyPgColumn;
  language: AnyPgColumn;
}

/** Whether `locale` is the default language: the records' own columns. */
export const isDefaultLanguage = (locale: string) => locale === DEFAULT_LANGUAGE;

/**
 * A record's text in `locale`, from a subquery: its translation, or its own
 * `column` without one. For a record read inside another (a relational
 * query's `extras`, where `id` and `column` are of the aliased table it
 * gets): `extras: { name: (t) => localized(t.id, t.name, UOM_TRANSLATIONS, uomTranslation.name, locale) }`.
 * Lists that sort by the text use translationJoin instead.
 */
export function localized<T = string>(
  id: AnyPgColumn,
  column: AnyPgColumn,
  translations: Translations,
  translated: AnyPgColumn,
  locale: string,
): SQL<T> {
  if (isDefaultLanguage(locale)) {
    return sql<T>`${column}`;
  }
  return sql<T>`coalesce((select ${translated} from ${translations.table} where ${translations.key} = ${id} and ${translations.language} = ${locale}), ${column})`;
}

/**
 * The join condition of a record's translation in `locale`, for a list:
 * `.leftJoin(uomTranslation, translationJoin(uom.id, UOM_TRANSLATIONS, locale))`,
 * then `coalesce(uomTranslation.name, uom.name)` (translatedText) is a
 * column to select, filter and sort by. In the default language nothing
 * matches, so the record's own text shows.
 */
export function translationJoin(id: AnyPgColumn, translations: Translations, locale: string): SQL {
  if (isDefaultLanguage(locale)) {
    return sql`false`;
  }
  return and(eq(translations.key, id), eq(translations.language, locale)) as SQL;
}

/**
 * Whether a record's own `column` or one of its translations' `translated`
 * matches the ILIKE `pattern`: a list's text filter, in every language.
 */
export function matchesInAnyLanguage(
  id: AnyPgColumn,
  column: AnyPgColumn,
  translations: Translations,
  translated: AnyPgColumn,
  pattern: string,
): SQL {
  return sql`(${column} ilike ${pattern} or exists (select 1 from ${translations.table} where ${translations.key} = ${id} and ${translated} ilike ${pattern}))`;
}

/** A record's text after translationJoin: its translation, or its own. */
export const translatedText = <T = string>(translated: AnyPgColumn, column: AnyPgColumn) =>
  sql<T>`coalesce(${translated}, ${column})`;

/**
 * `text` in the order of `locale` (accents, case), for ORDER BY: the
 * ICU collation of the language, which the official PostgreSQL images have.
 */
export const collated = (text: SQL | AnyPgColumn, locale: string) =>
  sql`${text} collate ${sql.identifier(`${locale}-x-icu`)}`;
