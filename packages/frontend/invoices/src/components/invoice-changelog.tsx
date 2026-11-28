"use client";

import { useTranslations } from "next-intl";
import {
  ChangelogSheet,
  type ChangeFieldConfig,
} from "@dafne/frontend-changelog/components/changelog-drawer";
import type { InvoiceDetail } from "../types.ts";
import { getInvoiceChanges } from "../actions.ts";

/**
 * The invoice's change log, in a sheet (opened from its actions menu).
 * `fields` names the logged fields; a field's `value` or `summary` shows it
 * otherwise (e.g. a record's name for its id: ResolvedName, in
 * @dafne/frontend-changelog/components/change-values).
 */
export function InvoiceChangelogSheet({
  invoiceId,
  open,
  onOpenChange,
}: {
  invoiceId: InvoiceDetail["id"];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations();
  const fields: Record<string, ChangeFieldConfig> = {
    status: { label: t("invoices.fields.status") },
  };

  return (
    <ChangelogSheet
      open={open}
      onOpenChange={onOpenChange}
      load={(query) => getInvoiceChanges(invoiceId, query)}
      fields={fields}
    />
  );
}
