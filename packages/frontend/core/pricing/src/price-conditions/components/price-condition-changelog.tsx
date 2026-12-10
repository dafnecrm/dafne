"use client";

import { useTranslations } from "next-intl";
import {
  ChangelogSheet,
  type ChangeFieldConfig,
} from "@dafne/frontend-changelog/components/changelog-drawer";
import type { PriceConditionDetail } from "../types.ts";
import { getPriceConditionChanges } from "../actions.ts";

/**
 * The price condition's change log, in a sheet (opened from its actions menu).
 * `fields` names the logged fields; a field's `value` or `summary` shows it
 * otherwise (e.g. a record's name for its id: ResolvedName, in
 * @dafne/frontend-changelog/components/change-values).
 */
export function PriceConditionChangelogSheet({
  priceConditionId,
  open,
  onOpenChange,
}: {
  priceConditionId: PriceConditionDetail["id"];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations();
  const fields: Record<string, ChangeFieldConfig> = {
    name: { label: t("priceConditions.fields.name") },
    priority: { label: t("priceConditions.fields.priority") },
    discountPercent: { label: t("priceConditions.fields.discountPercent") },
    validFrom: { label: t("priceConditions.fields.validFrom") },
    validTo: { label: t("priceConditions.fields.validTo") },
    active: { label: t("priceConditions.fields.active") },
    customerId: { label: t("priceConditions.fields.customerId") },
    productId: { label: t("priceConditions.fields.productId") },
    uomKind: { label: t("priceConditions.fields.uomKind") },
    minQuantity: { label: t("priceConditions.fields.minQuantity") },
    minQuantityUomId: { label: t("priceConditions.fields.minQuantityUomId") },
  };

  return (
    <ChangelogSheet
      open={open}
      onOpenChange={onOpenChange}
      load={(query) => getPriceConditionChanges(priceConditionId, query)}
      fields={fields}
    />
  );
}
