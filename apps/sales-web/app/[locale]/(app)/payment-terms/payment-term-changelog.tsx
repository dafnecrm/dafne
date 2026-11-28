"use client";

import { useTranslations } from "next-intl";
import {
  ChangelogSheet,
  type ChangeFieldConfig,
} from "@dafne/frontend-changelog/components/changelog-drawer";
import type { PaymentTermDetail } from "@/lib/payment-terms";
import { getPaymentTermChanges } from "./actions";

/**
 * The payment term's change log, in a sheet (opened from its actions menu).
 * `fields` names the logged fields; a field's `value` or `summary` shows it
 * otherwise (e.g. a record's name for its id: ResolvedName, in
 * @dafne/frontend-changelog/components/change-values).
 */
export function PaymentTermChangelogSheet({
  paymentTermId,
  open,
  onOpenChange,
}: {
  paymentTermId: PaymentTermDetail["id"];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations();
  const fields: Record<string, ChangeFieldConfig> = {
    id: { label: t("paymentTerms.fields.id") },
    description: { label: t("paymentTerms.fields.description") },
    days: { label: t("paymentTerms.fields.days") },
    active: { label: t("paymentTerms.fields.active") },
  };

  return (
    <ChangelogSheet
      open={open}
      onOpenChange={onOpenChange}
      load={(query) => getPaymentTermChanges(paymentTermId, query)}
      fields={fields}
    />
  );
}
