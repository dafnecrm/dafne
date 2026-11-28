import {
  CalendarPlusIcon,
  FingerprintIcon,
  HistoryIcon,
  UserPenIcon,
  UserPlusIcon,
  TextIcon,
  HashIcon,
  ToggleLeftIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import CopyButton from "@dafne/frontend-ui/components/copy-button";
import { Detail, DetailSection } from "@dafne/frontend-ui/components/detail";
import { LocalDate } from "@dafne/frontend-ui/components/local-date";
import type { PaymentTermDetail } from "@/lib/payment-terms";

/** The details of a payment term: its fields, then who created and updated it. */
export function PaymentTermDetails({
  paymentTerm,
}: {
  paymentTerm: PaymentTermDetail;
}) {
  const t = useTranslations();
  return (
    <>
      <DetailSection
        title={t("paymentTerms.sections.details")}
        groupVariant="grid"
      >
        <Detail icon={TextIcon} label={t("paymentTerms.fields.description")}>
          {paymentTerm.description}
        </Detail>
        <Detail icon={HashIcon} label={t("paymentTerms.fields.days")}>
          {paymentTerm.days}
        </Detail>
        <Detail icon={ToggleLeftIcon} label={t("paymentTerms.fields.active")}>
          {paymentTerm.active === null
            ? "—"
            : t(paymentTerm.active ? "common.yes" : "common.no")}
        </Detail>
      </DetailSection>
      <DetailSection title={t("common.record.title")} defaultOpen={false}>
        <Detail icon={FingerprintIcon} label={t("paymentTerms.fields.id")}>
          <div className="flex items-center gap-2">
            <code className="truncate font-sans text-xs">{paymentTerm.id}</code>
            <CopyButton
              variant="ghost"
              size="xs"
              value={String(paymentTerm.id)}
            />
          </div>
        </Detail>
        <Detail icon={CalendarPlusIcon} label={t("common.record.created")}>
          <LocalDate value={paymentTerm.createdAt} format="dateTime" />
        </Detail>
        <Detail icon={UserPlusIcon} label={t("common.record.createdBy")}>
          {paymentTerm.createdBy?.name ?? "—"}
        </Detail>
        <Detail icon={HistoryIcon} label={t("common.record.updated")}>
          <LocalDate value={paymentTerm.updatedAt} format="dateTime" />
        </Detail>
        <Detail icon={UserPenIcon} label={t("common.record.updatedBy")}>
          {paymentTerm.updatedBy?.name ?? "—"}
        </Detail>
      </DetailSection>
    </>
  );
}
