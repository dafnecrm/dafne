import {
  CalendarPlusIcon,
  FingerprintIcon,
  HistoryIcon,
  UserPenIcon,
  UserPlusIcon,
  LinkIcon,
  TagIcon,
  CalendarIcon,
  TextIcon,
  CalendarClockIcon,
} from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import CopyButton from "@dafne/frontend-ui/components/copy-button";
import { Detail, DetailSection } from "@dafne/frontend-ui/components/detail";
import { LocalDate } from "@dafne/frontend-ui/components/local-date";
import type { InvoiceDetail } from "../types.ts";
import { useOptionLabel } from "@dafne/frontend-ui/hooks/use-option-labels";
import { InvoiceItemTable } from "./invoice-items-table.tsx";
import { InvoiceStatusBadge } from "./invoice-status-badge.tsx";
import { UserHoverCard } from "@dafne/frontend-users/components/user-text";

/**
 * The details of an invoice: its fields, then who created and updated it.
 * The customer links to `<customersPath>/<id>`, the sales order to
 * `<salesOrdersPath>/<id>` (the app's pages).
 *
 * @dafne-ignore: customerId
 */
export function InvoiceDetails({
  invoice,
  customersPath,
  salesOrdersPath,
}: {
  invoice: InvoiceDetail;
  customersPath: string;
  salesOrdersPath: string;
}) {
  const t = useTranslations();
  const optionLabel = useOptionLabel();

  return (
    <>
      <DetailSection title={t("invoices.sections.details")} groupVariant="grid">
        <Detail icon={LinkIcon} label={t("invoices.fields.customerId")}>
          <Link
            href={`${customersPath}/${encodeURIComponent(invoice.customer.id)}`}
            className="hover:underline"
          >
            {invoice.customer.name}
          </Link>
        </Detail>
        <Detail icon={LinkIcon} label={t("invoices.fields.salesOrderId")}>
          <Link
            href={`${salesOrdersPath}/${encodeURIComponent(invoice.salesOrder.id)}`}
            className="hover:underline"
          >
            {t("invoices.fields.salesOrderId")} {invoice.salesOrder.id}
          </Link>
        </Detail>
        <Detail icon={TagIcon} label={t("invoices.fields.status")}>
          <InvoiceStatusBadge status={invoice.status} />
        </Detail>
        <Detail icon={CalendarIcon} label={t("invoices.fields.dueAt")}>
          <LocalDate value={invoice.dueAt} format="longDate" />
        </Detail>
        <Detail icon={LinkIcon} label={t("invoices.fields.paymentTermId")}>
          {invoice.paymentTermId ? invoice.paymentTerm?.description : "—"}
        </Detail>
        <Detail icon={TextIcon} label={t("invoices.fields.notes")} wide>
          {invoice.notes ?? "—"}
        </Detail>
      </DetailSection>

      <DetailSection title={t("invoices.sections.dates")} groupVariant="grid">
        <Detail icon={CalendarClockIcon} label={t("invoices.fields.sentAt")}>
          {invoice.sentAt ? (
            <LocalDate value={invoice.sentAt} format="dateTime" />
          ) : (
            "—"
          )}
        </Detail>
        <Detail icon={CalendarClockIcon} label={t("invoices.fields.paidAt")}>
          {invoice.paidAt ? (
            <LocalDate value={invoice.paidAt} format="dateTime" />
          ) : (
            "—"
          )}
        </Detail>
        <Detail
          icon={CalendarClockIcon}
          label={t("invoices.fields.cancelledAt")}
        >
          {invoice.cancelledAt ? (
            <LocalDate value={invoice.cancelledAt} format="dateTime" />
          ) : (
            "—"
          )}
        </Detail>
      </DetailSection>

      <DetailSection title={t("invoices.sections.items")}>
        <InvoiceItemTable items={invoice.items} />
      </DetailSection>

      <DetailSection
        title={t("common.record.title")}
        defaultOpen={false}
        groupVariant="grid"
      >
        <Detail icon={FingerprintIcon} label={t("invoices.fields.id")}>
          <div className="flex items-center gap-2">
            <code className="truncate font-sans text-xs">{invoice.id}</code>
            <CopyButton variant="ghost" size="xs" value={String(invoice.id)} />
          </div>
        </Detail>
        <Detail icon={CalendarPlusIcon} label={t("common.record.created")}>
          <LocalDate value={invoice.createdAt} format="dateTime" />
        </Detail>
        <Detail icon={UserPlusIcon} label={t("common.record.createdBy")}>
          <UserHoverCard user={invoice.createdBy} />
        </Detail>
        <Detail icon={HistoryIcon} label={t("common.record.updated")}>
          <LocalDate value={invoice.updatedAt} format="dateTime" />
        </Detail>
        <Detail icon={UserPenIcon} label={t("common.record.updatedBy")}>
          <UserHoverCard user={invoice.updatedBy} />
        </Detail>
      </DetailSection>
    </>
  );
}
