import {
  CalendarPlusIcon,
  FingerprintIcon,
  HistoryIcon,
  UserPenIcon,
  UserPlusIcon,
  TagIcon,
  LinkIcon,
  TextIcon,
  LanguagesIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import CopyButton from "@dafne/frontend-ui/components/copy-button";
import { Detail, DetailSection } from "@dafne/frontend-ui/components/detail";
import { LocalDate } from "@dafne/frontend-ui/components/local-date";
import type { EmailTemplateDetail } from "../types.ts";
import {
  EMAIL_TEMPLATE_EVENT_OPTIONS,
  EMAIL_TEMPLATE_LANGUAGE_OPTIONS,
} from "../email-templates-table.ts";
import { useOptionLabel } from "@dafne/frontend-ui/hooks/use-option-labels";
import { UserHoverCard } from "@dafne/frontend-users/components/user-text";

/** The details of an email template: its fields, then who created and updated it. */
export function EmailTemplateDetails({
  emailTemplate,
}: {
  emailTemplate: EmailTemplateDetail;
}) {
  const t = useTranslations();
  const optionLabel = useOptionLabel();
  return (
    <>
      <DetailSection
        title={t("emailTemplates.sections.details")}
        groupVariant="grid"
      >
        <Detail icon={TagIcon} label={t("emailTemplates.fields.event")}>
          {optionLabel(EMAIL_TEMPLATE_EVENT_OPTIONS, emailTemplate.event)}
        </Detail>
        <Detail icon={LanguagesIcon} label={t("emailTemplates.fields.language")}>
          {optionLabel(EMAIL_TEMPLATE_LANGUAGE_OPTIONS, emailTemplate.language)}
        </Detail>
        <Detail
          icon={LinkIcon}
          label={t("emailTemplates.fields.resendTemplateId")}
        >
          <code className="font-sans text-xs">
            {emailTemplate.resendTemplateId}
          </code>
        </Detail>
        <Detail icon={TextIcon} label={t("emailTemplates.fields.description")}>
          {emailTemplate.description ?? "—"}
        </Detail>
      </DetailSection>
      <DetailSection title={t("common.record.title")} defaultOpen={false}>
        <Detail icon={FingerprintIcon} label={t("emailTemplates.fields.id")}>
          <div className="flex items-center gap-2">
            <code className="truncate font-sans text-xs">
              {emailTemplate.id}
            </code>
            <CopyButton
              variant="ghost"
              size="xs"
              value={String(emailTemplate.id)}
            />
          </div>
        </Detail>
        <Detail icon={CalendarPlusIcon} label={t("common.record.created")}>
          <LocalDate value={emailTemplate.createdAt} format="dateTime" />
        </Detail>
        <Detail icon={UserPlusIcon} label={t("common.record.createdBy")}>
          <UserHoverCard user={emailTemplate.createdBy} />
        </Detail>
        <Detail icon={HistoryIcon} label={t("common.record.updated")}>
          <LocalDate value={emailTemplate.updatedAt} format="dateTime" />
        </Detail>
        <Detail icon={UserPenIcon} label={t("common.record.updatedBy")}>
          <UserHoverCard user={emailTemplate.updatedBy} />
        </Detail>
      </DetailSection>
    </>
  );
}
