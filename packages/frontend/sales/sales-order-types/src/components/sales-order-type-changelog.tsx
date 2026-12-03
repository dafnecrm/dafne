"use client";

import { useTranslations } from "next-intl";
import {
  ChangelogSheet,
  type ChangeFieldConfig,
} from "@dafne/frontend-changelog/components/changelog-drawer";
import type { SalesOrderTypeDetail } from "../types.ts";
import { getSalesOrderTypeChanges } from "../actions.ts";

/**
 * The sales order type's change log, in a sheet (opened from its actions menu).
 * `fields` names the logged fields; a field's `value` or `summary` shows it
 * otherwise (e.g. a record's name for its id: ResolvedName, in
 * @dafne/frontend-changelog/components/change-values).
 */
export function SalesOrderTypeChangelogSheet({
  salesOrderTypeId,
  open,
  onOpenChange,
}: {
  salesOrderTypeId: SalesOrderTypeDetail["id"];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations();
  const fields: Record<string, ChangeFieldConfig> = {
    id: { label: t("salesOrderTypes.fields.id") },
    description: { label: t("salesOrderTypes.fields.description") },
    active: { label: t("salesOrderTypes.fields.active") },
    translations: { label: t("salesOrderTypes.fields.translations") },
  };

  return (
    <ChangelogSheet
      open={open}
      onOpenChange={onOpenChange}
      load={(query) => getSalesOrderTypeChanges(salesOrderTypeId, query)}
      fields={fields}
    />
  );
}
