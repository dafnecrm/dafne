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
import { useLocale, useTranslations } from "next-intl";
import { translated } from "@dafne/contracts";
import CopyButton from "@dafne/frontend-ui/components/copy-button";
import { Detail, DetailSection } from "@dafne/frontend-ui/components/detail";
import { DetailTranslations } from "@dafne/frontend-ui/components/detail-translations";
import { LocalDate } from "@dafne/frontend-ui/components/local-date";
import type { PaymentTermDetail } from "../types.ts";
import { UserHoverCard } from "@dafne/frontend-users/components/user-text";

/** The details of a payment term: its fields, then who created and updated it. */
export function PaymentTermDetails({
  paymentTerm,
}: {
  paymentTerm: PaymentTermDetail;
}) {
  const t = useTranslations();
  const locale = useLocale();
  return (
    <>
      <DetailSection
        title={t("paymentTerms.sections.details")}
        groupVariant="grid"
      >
        <Detail icon={TextIcon} label={t("paymentTerms.fields.description")}>
          {translated(paymentTerm, "description", locale)}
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
      <DetailTranslations
        title={t("common.translations.title")}
        empty={t("common.translations.none")}
        locale={locale}
        translations={paymentTerm.translations.map(({ language, description }) => ({ language, text: description }))}
      />
      <DetailSection title={t("common.record.title")} defaultOpen={false} groupVariant="grid">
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
          <UserHoverCard user={paymentTerm.createdBy} />
        </Detail>
        <Detail icon={HistoryIcon} label={t("common.record.updated")}>
          <LocalDate value={paymentTerm.updatedAt} format="dateTime" />
        </Detail>
        <Detail icon={UserPenIcon} label={t("common.record.updatedBy")}>
          <UserHoverCard user={paymentTerm.updatedBy} />
        </Detail>
      </DetailSection>
    </>
  );
}
