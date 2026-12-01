import { LanguagesIcon } from "lucide-react";
import { type ReactNode } from "react";
import { Detail, DetailSection } from "./detail";

/**
 * A record's texts in the other languages (its translations), closed by
 * default: a Detail per language, labelled with the language's name in
 * `locale` (e.g. "English"), or `empty` when there are none.
 *
 *   <DetailTranslations
 *     title={t("common.translations.title")}
 *     empty={t("common.translations.none")}
 *     locale={locale}
 *     translations={product.translations.map((t) => ({ language: t.language, text: t.name }))}
 *   />
 */
export function DetailTranslations({
  title,
  empty,
  locale,
  translations,
}: {
  title: string;
  empty: string;
  locale: string;
  translations: { language: string; text: ReactNode }[];
}) {
  const languages = new Intl.DisplayNames([locale], { type: "language" });
  return (
    <DetailSection title={title} defaultOpen={false}>
      {translations.length === 0 && (
        <p className="text-muted-foreground text-sm">{empty}</p>
      )}
      {translations.map(({ language, text }) => (
        <Detail
          key={language}
          icon={LanguagesIcon}
          label={languages.of(language) ?? language}
        >
          {text}
        </Detail>
      ))}
    </DetailSection>
  );
}
