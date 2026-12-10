import {
  CalendarPlusIcon,
  FingerprintIcon,
  HistoryIcon,
  UserPenIcon,
  UserPlusIcon,
  TextIcon,
  HashIcon,
  CalendarIcon,
  ToggleLeftIcon,
  LinkIcon,
  TagIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import CopyButton from "@dafne/frontend-ui/components/copy-button";
import { Detail, DetailSection } from "@dafne/frontend-ui/components/detail";
import { LocalDate } from "@dafne/frontend-ui/components/local-date";
import { UserHoverCard } from "@dafne/frontend-users/components/user-text";
import type { PriceConditionDetail } from "../types.ts";
import { PRICE_CONDITION_UOM_KIND_OPTIONS } from "../price-conditions-table.ts";
import { useOptionLabel } from "@dafne/frontend-ui/hooks/use-option-labels";

/**
 * The details of a price condition: its fields (and `scope`, an area's
 * own, e.g. the sales order type), then who created and updated it.
 */
export function PriceConditionDetails({
  priceCondition,
  scope,
}: {
  priceCondition: PriceConditionDetail;
  scope?: ReactNode;
}) {
  const t = useTranslations();
  const optionLabel = useOptionLabel();
  return (
    <>
      <DetailSection
        title={t("priceConditions.sections.details")}
        groupVariant="grid"
      >
        <Detail icon={TextIcon} label={t("priceConditions.fields.name")}>
          {priceCondition.name}
        </Detail>
        <Detail icon={HashIcon} label={t("priceConditions.fields.priority")}>
          {priceCondition.priority}
        </Detail>
        <Detail
          icon={HashIcon}
          label={t("priceConditions.fields.discountPercent")}
        >
          {`${priceCondition.discountPercent} %`}
        </Detail>
        <Detail
          icon={CalendarIcon}
          label={t("priceConditions.fields.validFrom")}
        >
          {priceCondition.validFrom ? (
            <LocalDate value={priceCondition.validFrom} format="longDate" />
          ) : (
            "—"
          )}
        </Detail>
        <Detail icon={CalendarIcon} label={t("priceConditions.fields.validTo")}>
          {priceCondition.validTo ? (
            <LocalDate value={priceCondition.validTo} format="longDate" />
          ) : (
            "—"
          )}
        </Detail>
        <Detail
          icon={ToggleLeftIcon}
          label={t("priceConditions.fields.active")}
        >
          {t(priceCondition.active ? "common.yes" : "common.no")}
        </Detail>
        <Detail icon={LinkIcon} label={t("priceConditions.fields.customerId")}>
          {priceCondition.customer?.name ?? t("priceConditions.hints.any")}
        </Detail>
        <Detail icon={LinkIcon} label={t("priceConditions.fields.productId")}>
          {priceCondition.product?.name ?? t("priceConditions.hints.any")}
        </Detail>
        <Detail icon={TagIcon} label={t("priceConditions.fields.uomKind")}>
          {priceCondition.uomKind
            ? optionLabel(PRICE_CONDITION_UOM_KIND_OPTIONS, priceCondition.uomKind)
            : t("priceConditions.hints.any")}
        </Detail>
        <Detail icon={HashIcon} label={t("priceConditions.fields.minQuantity")}>
          {priceCondition.minQuantity === null
            ? "—"
            : `${priceCondition.minQuantity} ${priceCondition.minQuantityUom?.name ?? priceCondition.minQuantityUomId}`}
        </Detail>
        {scope}
      </DetailSection>
      <DetailSection title={t("common.record.title")} defaultOpen={false} groupVariant="grid">
        <Detail icon={FingerprintIcon} label={t("priceConditions.fields.id")}>
          <div className="flex items-center gap-2">
            <code className="truncate font-sans text-xs">
              {priceCondition.id}
            </code>
            <CopyButton
              variant="ghost"
              size="xs"
              value={String(priceCondition.id)}
            />
          </div>
        </Detail>
        <Detail icon={CalendarPlusIcon} label={t("common.record.created")}>
          <LocalDate value={priceCondition.createdAt} format="dateTime" />
        </Detail>
        <Detail icon={UserPlusIcon} label={t("common.record.createdBy")}>
          <UserHoverCard user={priceCondition.createdBy} />
        </Detail>
        <Detail icon={HistoryIcon} label={t("common.record.updated")}>
          <LocalDate value={priceCondition.updatedAt} format="dateTime" />
        </Detail>
        <Detail icon={UserPenIcon} label={t("common.record.updatedBy")}>
          <UserHoverCard user={priceCondition.updatedBy} />
        </Detail>
      </DetailSection>
    </>
  );
}
