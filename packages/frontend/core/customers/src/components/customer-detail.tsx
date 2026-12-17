import { useTranslations } from "next-intl";
import { useOptionLabel } from "@dafne/frontend-ui/hooks/use-option-labels";
import {
  CalendarPlusIcon,
  FingerprintIcon,
  HistoryIcon,
  MailIcon,
  PhoneIcon,
  UserPenIcon,
  UserPlusIcon,
  TagIcon,
  CalendarIcon,
  IdCardIcon,
  Building2Icon,
  SquareUserIcon,
  TextIcon,
  LanguagesIcon,
  LinkIcon,
  UserRoundIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import CopyButton from "@dafne/frontend-ui/components/copy-button";
import { Detail, DetailSection } from "@dafne/frontend-ui/components/detail";
import { LocalDate } from "@dafne/frontend-ui/components/local-date";
import { PlainDate } from "@dafne/frontend-ui/components/plain-date";
import type { CustomerDetail } from "../types.ts";
import { CUSTOMER_TYPE_OPTIONS } from "../customers-table.ts";
import { CustomerAddressTable } from "./customer-address-table.tsx";
import { TextEditorContent } from "@dafne/frontend-ui/components/text-editor";
import { UserHoverCard } from "@dafne/frontend-users/components/user-text";

/**
 * The details of a customer: type and tax data, contact, addresses, then
 * who created and updated it. `path` is the app's customers list.
 * `children` are extra sections, shown before the record: libs that build
 * on customers (e.g. the sales orders) add theirs from the app's page.
 */
export function CustomerDetails({
  customer,
  path,
  children,
}: {
  customer: CustomerDetail;
  path: string;
  children?: ReactNode;
}) {
  const t = useTranslations();
  const optionLabel = useOptionLabel();

  return (
    <>
      {/* Details */}
      <DetailSection
        title={t("customers.sections.details")}
        groupVariant="grid"
      >
        <Detail field="name" icon={SquareUserIcon} label={t("customers.fields.name")}>
          {customer.name}
        </Detail>
        <Detail field="type" icon={TagIcon} label={t("customers.fields.type")}>
          {optionLabel(CUSTOMER_TYPE_OPTIONS, customer.type)}
        </Detail>
        {/* Each type has its own fields (the other type's are always empty). */}
        {customer.type === "person" && (
          <Detail field="birthDate" icon={CalendarIcon} label={t("customers.fields.birthDate")}>
            {customer.birthDate ? (
              <PlainDate value={customer.birthDate} format="longDate" />
            ) : (
              "—"
            )}
          </Detail>
        )}
        {customer.type === "person" && (
          <Detail field="fiscalCode" icon={IdCardIcon} label={t("customers.fields.fiscalCode")}>
            {customer.fiscalCode ?? "—"}
          </Detail>
        )}
        {customer.type === "company" && (
          <Detail field="vatNumber" icon={Building2Icon} label={t("customers.fields.vatNumber")}>
            {customer.vatNumber ?? "—"}
          </Detail>
        )}

        <Detail field="language" icon={LanguagesIcon} label={t("customers.fields.language")}>
          {t(`customers.language.${customer.language ?? "none"}`)}
        </Detail>

        <Detail field="paymentTermId" icon={LinkIcon} label={t("customers.fields.paymentTermId")}>
          {customer.paymentTerm?.description ?? "-"}
        </Detail>

        <Detail field="assignedToId" icon={UserRoundIcon} label={t("customers.fields.assignedToId")}>
          <UserHoverCard user={customer.assignedTo} />
        </Detail>

        <Detail field="notes" icon={TextIcon} label={t("customers.fields.notes")} wide>
          {customer.notes ? (
            <TextEditorContent html={customer.notes} className="font-normal" />
          ) : (
            "—"
          )}
        </Detail>
      </DetailSection>

      {/* Contact */}
      <DetailSection
        title={t("customers.sections.contact")}
        groupVariant="grid"
      >
        <Detail field="email" icon={MailIcon} label={t("customers.fields.email")}>
          {customer.email ? (
            <a
              href={`mailto:${customer.email}`}
              className="underline-offset-4 hover:underline"
            >
              {customer.email}
            </a>
          ) : (
            "—"
          )}
        </Detail>
        <Detail field="phone" icon={PhoneIcon} label={t("customers.fields.phone")}>
          {customer.phone ? (
            <a
              href={`tel:${customer.phone}`}
              className="underline-offset-4 hover:underline"
            >
              {customer.phone}
            </a>
          ) : (
            "—"
          )}
        </Detail>
      </DetailSection>

      {/* Addresses */}
      <DetailSection title={t("customers.sections.addresses")}>
        <CustomerAddressTable
          addresses={customer.addresses.map((addr) => ({
            city: addr.city,
            countryCode: addr.countryCode,
            postalCode: addr.postalCode,
            street: addr.street,
            type: addr.type,
          }))}
        />
      </DetailSection>

      {/* Sections of other libs */}
      {children}

      {/* Record */}
      <DetailSection
        title={t("common.record.title")}
        defaultOpen={false}
        groupVariant="grid"
      >
        <Detail field="id" icon={FingerprintIcon} label={t("customers.fields.id")}>
          <div className="flex items-center gap-2">
            <code className="truncate font-sans text-xs">{customer.id}</code>
            <CopyButton variant="ghost" size="xs" value={String(customer.id)} />
          </div>
        </Detail>
        <Detail icon={CalendarPlusIcon} label={t("common.record.created")}>
          <LocalDate value={customer.createdAt} format="dateTime" />
        </Detail>
        <Detail icon={UserPlusIcon} label={t("common.record.createdBy")}>
          <UserHoverCard user={customer.createdBy} />
        </Detail>
        <Detail icon={HistoryIcon} label={t("common.record.updated")}>
          <LocalDate value={customer.updatedAt} format="dateTime" />
        </Detail>
        <Detail icon={UserPenIcon} label={t("common.record.updatedBy")}>
          <UserHoverCard user={customer.updatedBy} />
        </Detail>
      </DetailSection>
    </>
  );
}
