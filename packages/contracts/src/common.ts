import { z } from 'zod';
import type { ContractLocale, ContractMessageKey } from './messages/index.ts';

/** Required text: trimmed, so a blank value fails with `error` (a message key). */
export const requiredText = (max: number, error: ContractMessageKey) =>
  z.string().trim().min(1, { error }).max(max);

/** Required number. */
export const requiredNumber = (error: ContractMessageKey) =>
  z.coerce.number({ error });

/**
 * Required whole number, e.g. an item's position: null or missing (a
 * blank number input) fail with `error`, like anything that isn't a whole
 * number.
 */
export const requiredInt = (error: ContractMessageKey) =>
  z.preprocess((value) => value ?? undefined, z.number({ error }).int({ error }));

/**
 * Optional text: trimmed, and blank, null or missing all become null, so a
 * form can send "" for an empty field. `inner` validates the rest.
 */
export const optionalText = <T extends z.ZodType<string, string>>(inner: T) =>
  z
    .string()
    .trim()
    .transform((value) => value || null)
    .pipe(inner.nullable())
    .nullish()
    .transform((value) => value ?? null);

/**
 * The languages documents can be made in: a customer's language picks the
 * template of its documents, and formats their numbers and dates. The same
 * languages the contracts' messages have.
 */
export const LANGUAGES = ['en', 'it'] as const satisfies readonly ContractLocale[];
export type Language = (typeof LANGUAGES)[number];

/**
 * The default language: translatable labels (a product's name, a payment
 * term's description…) keep it in the record's own columns, and the other
 * languages fall back to it.
 */
export const DEFAULT_LANGUAGE = 'en' satisfies Language;

/** The languages a label can be translated into: every one but the default. */
export const TRANSLATION_LANGUAGES = LANGUAGES.filter(
  (language): language is Exclude<Language, typeof DEFAULT_LANGUAGE> =>
    language !== DEFAULT_LANGUAGE,
) as [Exclude<Language, typeof DEFAULT_LANGUAGE>, ...Exclude<Language, typeof DEFAULT_LANGUAGE>[]];
export type TranslationLanguage = (typeof TRANSLATION_LANGUAGES)[number];

/** A translated field: its maximum length, and its message when required. */
export interface TranslatedField {
  max: number;
  /** Set for a field every translation must fill (e.g. a name). */
  required?: ContractMessageKey;
}

/** A translation as the backend gets it: its language and its fields. */
export type Translation<F extends Record<string, TranslatedField>> = {
  language: TranslationLanguage;
} & { [K in keyof F]: F[K] extends { required: string } ? string : string | null };

/**
 * The translations of a record's labels into the other languages, e.g.
 * `translationsSchema({ name: { max: 255, required: msg(…) }, description: { max: 65535 } })`:
 * at most one per language, none in the default one (that is the record's
 * own fields). Text is trimmed, blank is null. A translation left blank
 * (e.g. a form's row nobody filled) is dropped; one with some text must
 * fill the required fields. A language left out shows the default text.
 * Replaced with the record.
 */
export const translationsSchema = <F extends Record<string, TranslatedField>>(fields: F) => {
  const shape = Object.fromEntries(
    Object.entries(fields).map(([key, { max }]) => [key, optionalText(z.string().max(max))]),
  ) as { [K in keyof F]: ReturnType<typeof optionalText<z.ZodString>> };
  const keys = Object.keys(fields);
  const blank = (translation: Record<string, unknown>) => keys.every((key) => translation[key] == null);
  return z
    .array(
      z.strictObject({
        language: z.enum(TRANSLATION_LANGUAGES, {
          error: 'common.translations.language.invalid' satisfies ContractMessageKey,
        }),
        ...shape,
      }),
    )
    .default([])
    .superRefine((translations, ctx) => {
      // The generic shape hides the fields from the type checker.
      const rows = translations as ({ language: string } & Record<string, unknown>)[];
      const languages: string[] = [];
      rows.forEach((row, i) => {
        if (blank(row)) {
          return;
        }
        if (languages.includes(row.language)) {
          ctx.addIssue({
            code: 'custom',
            path: [i, 'language'],
            message: 'common.translations.languageTaken' satisfies ContractMessageKey,
          });
        }
        languages.push(row.language);
        for (const [key, { required }] of Object.entries(fields)) {
          if (required && row[key] == null) {
            ctx.addIssue({ code: 'custom', path: [i, key], message: required });
          }
        }
      });
    })
    .transform(
      (translations) =>
        (translations as unknown as Record<string, unknown>[]).filter(
          (row) => !blank(row),
        ) as unknown as Translation<F>[],
    );
};

/**
 * The text of `field` in `language`: its translation, or the record's own
 * (the default language) when there is none.
 */
export function translated<
  R extends { translations?: readonly { language: string }[] },
  K extends keyof R & string,
>(record: R, field: K, language: string): R[K] {
  const translation = record.translations?.find((t) => t.language === language) as
    | Partial<Record<K, R[K] | null>>
    | undefined;
  return translation?.[field] ?? record[field];
}

/** limit and offset of a paged list, from the query string. */
export const pageQuery = {
  limit: z.coerce.number().int().min(1).max(100).optional(),
  offset: z.coerce.number().int().min(0).optional(),
};

/**
 * A page of a list (the response of `GET /<resource>`): the records, how
 * many match in all, and the `limit` and `offset` it was read with.
 */
export interface Page<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}

export const SORT_DIRECTIONS = ['asc', 'desc'] as const;
export type SortDirection = (typeof SORT_DIRECTIONS)[number];

/**
 * A response type as the client receives it: JSON has no dates, so every
 * Date becomes an ISO string.
 */
export type Json<T> = T extends Date
  ? string
  : T extends (infer U)[]
    ? Json<U>[]
    : T extends object
      ? { [K in keyof T]: Json<T[K]> }
      : T;

/**
 * Optional date: blank, null or missing all become null, so a form can send
 * "" for an empty date field. Anything else must be a valid date.
 */
export const optionalDate = (error: ContractMessageKey) =>
  z
    .preprocess(
      (value) => (value === '' || value == null ? null : value),
      z.coerce.date({ error }).nullable(),
    )
    // Without it the key is required in z.input (preprocess takes unknown).
    .optional()
    .transform((value) => value ?? null);

/** A form sends ids as text: "" is no value, other text becomes a number (NaN fails). */
const idFromText = (value: unknown) =>
  typeof value === 'string'
    ? value.trim() === ''
      ? null
      : Number(value.trim())
    : value;

/** The id of another record (a serial column): a positive integer. */
const id = (error: ContractMessageKey) =>
  z.number({ error }).int({ error }).positive({ error });

/**
 * Required reference to another record, e.g. an order's customerId: its id,
 * as a number or as the text a form sends. Blank fails with `error`.
 */
export const requiredId = (error: ContractMessageKey) =>
  z.preprocess((value) => idFromText(value) ?? undefined, id(error));

/**
 * Optional reference to another record: blank, null or missing all become
 * null; anything else must be an id.
 */
export const optionalId = (error: ContractMessageKey) =>
  z
    .preprocess(idFromText, id(error).nullable())
    // Without it the key is required in z.input (preprocess takes unknown).
    .optional()
    .transform((value) => value ?? null);

/**
 * Required reference to a record with a uuid id: trimmed, and blank or
 * anything that isn't a uuid fails with `error`.
 */
export const requiredUuid = (error: ContractMessageKey) =>
  z.string({ error }).trim().pipe(z.guid({ error }));

/**
 * Optional reference to a record with a uuid id: blank, null or missing
 * all become null; anything else must be a uuid.
 */
export const optionalUuid = (error: ContractMessageKey) =>
  optionalText(z.guid({ error }));

/**
 * A decimal (like a price) times a number, rounded to `scale` digits: a
 * sales order item's price is its product's price × its unit's factor
 * (2.5 × 12 → 30 with scale 2).
 */
export function multiplyDecimal(value: number, by: number, scale: number): number {
  const product = value * by;
  // toFixed rounds 1.005 down (binary float): nudge by a tiny epsilon first.
  return Number((product + Math.sign(product) * Number.EPSILON * Math.abs(product)).toFixed(scale));
}
