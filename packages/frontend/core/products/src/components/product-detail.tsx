import { useLocale, useTranslations } from "next-intl";
import { translated } from "@dafne/contracts";
import {
  CalendarPlusIcon,
  FingerprintIcon,
  HistoryIcon,
  UserPenIcon,
  UserPlusIcon,
  TextIcon, BanknoteIcon, RulerIcon, ArrowRightLeftIcon
} from "lucide-react";
import CopyButton from "@dafne/frontend-ui/components/copy-button";
import { Detail, DetailSection } from "@dafne/frontend-ui/components/detail";
import { DetailTranslations } from "@dafne/frontend-ui/components/detail-translations";
import { LocalDate } from "@dafne/frontend-ui/components/local-date";
import { Currency } from "@dafne/frontend-ui/components/currency";
import type { ProductDetail } from "../types.ts";
import { TextEditorContent } from "@dafne/frontend-ui/components/text-editor";
import { UserHoverCard } from "@dafne/frontend-users/components/user-text";

/**
 * The details of a product: its fields (in the user's language, the
 * default one's without a translation), its translations, then who created
 * and updated it.
 */
export function ProductDetails({ product }: { product: ProductDetail }) {
  const t = useTranslations();
  const locale = useLocale();
  const description = translated(product, "description", locale);
  return (
    <>
      <DetailSection title={t("products.sections.details")} groupVariant="grid">
        <Detail icon={TextIcon} label={t("products.fields.name")}>
          {translated(product, "name", locale)}
        </Detail>
        <Detail icon={BanknoteIcon} label={t("products.fields.price")}>
          <Currency value={product.price} />
        </Detail>
        <Detail icon={RulerIcon} label={t("products.fields.uomId")}>
          {product.uom.id} · {product.uom.name}
        </Detail>
        <Detail icon={TextIcon} label={t("products.fields.description")} wide>
          {description ? (
            <TextEditorContent
              html={description}
              className="font-normal"
            />
          ) : (
            "—"
          )}
        </Detail>
      </DetailSection>
      <DetailSection title={t("products.sections.units")}>
        {product.units.length === 0 && (
          <p className="text-muted-foreground text-sm">
            {t("products.units.none")}
          </p>
        )}
        {product.units.map((unit) => (
          <Detail key={unit.uomId} icon={ArrowRightLeftIcon} label={unit.uom.name}>
            {t("products.units.equals", {
              unit: unit.uomId,
              factor: unit.factor,
              base: product.uomId,
            })}
          </Detail>
        ))}
      </DetailSection>
      <DetailTranslations
        title={t("common.translations.title")}
        empty={t("common.translations.none")}
        locale={locale}
        translations={product.translations.map(({ language, name }) => ({ language, text: name }))}
      />
      <DetailSection title={t("common.record.title")} defaultOpen={false} groupVariant="grid">
        <Detail icon={FingerprintIcon} label={t("products.fields.id")}>
          <div className="flex items-center gap-2">
            <code className="truncate font-sans text-xs">{product.id}</code>
            <CopyButton variant="ghost" size="xs" value={String(product.id)} />
          </div>
        </Detail>
        <Detail icon={CalendarPlusIcon} label={t("common.record.created")}>
          <LocalDate value={product.createdAt} format="dateTime" />
        </Detail>
        <Detail icon={UserPlusIcon} label={t("common.record.createdBy")}>
          <UserHoverCard user={product.createdBy} />
        </Detail>
        <Detail icon={HistoryIcon} label={t("common.record.updated")}>
          <LocalDate value={product.updatedAt} format="dateTime" />
        </Detail>
        <Detail icon={UserPenIcon} label={t("common.record.updatedBy")}>
          <UserHoverCard user={product.updatedBy} />
        </Detail>
      </DetailSection>
    </>
  );
}
