import { TRANSLATION_LANGUAGES, type TranslationLanguage } from "@dafne/contracts";

/** A row of a form's translations: one per language, its fields as text ("" when blank). */
export type TranslationRow<K extends string> = { language: TranslationLanguage } & Record<K, string>;

/**
 * A form's `translations`: a row per language other than the default one,
 * always in the same order (TRANSLATION_LANGUAGES), with the record's
 * `translations` where it has them and "" elsewhere. The contract drops the
 * rows left blank, so a language nobody translated isn't saved.
 *
 *   translations: translationRows(["name", "description"], product?.translations)
 */
export function translationRows<K extends string>(
  keys: readonly K[],
  translations: readonly ({ language: string } & Partial<Record<K, string | null>>)[] = [],
): TranslationRow<K>[] {
  return TRANSLATION_LANGUAGES.map((language) => {
    const found = translations.find((translation) => translation.language === language);
    return {
      language,
      ...(Object.fromEntries(keys.map((key) => [key, found?.[key] ?? ""])) as Record<K, string>),
    };
  });
}
