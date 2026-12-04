import { useOptionLabel } from "@dafne/frontend-ui/hooks/use-option-labels";
import { useTranslations } from "next-intl";
import {
  CalendarPlusIcon,
  FingerprintIcon,
  HistoryIcon,
  TagIcon,
  UserPenIcon,
  UserPlusIcon,
  CalendarClockIcon,
  TextIcon,
  UserCheck2Icon,
  UserRoundArrowLeftIcon,
  LinkIcon,
} from "lucide-react";
import CopyButton from "@dafne/frontend-ui/components/copy-button";
import { Detail, DetailSection } from "@dafne/frontend-ui/components/detail";
import { LocalDate } from "@dafne/frontend-ui/components/local-date";
import { TextEditorContent } from "@dafne/frontend-ui/components/text-editor";
import { UserHoverCard } from "@dafne/frontend-users/components/user-text";
import { ACTIVITY_TYPE_OPTIONS } from "../activity-type-options";
import { ActivityDetail } from "../types";
import { ActivityStatusBadge } from "./activity-status-badge";

/**
 * The details of an activity: its fields, then who created and updated it.
 * @dafne-ignore: customerId, completedById, assignedToId
 * */
export function ActivityDetails({ activity }: { activity: ActivityDetail }) {
  const t = useTranslations();
  const optionLabel = useOptionLabel();

  return (
    <>
      <DetailSection
        title={t("activities.sections.details")}
        groupVariant="grid"
      >
        <Detail icon={TextIcon} label={t("activities.fields.name")}>
          {activity.name}
        </Detail>
        <Detail icon={TagIcon} label={t("activities.fields.type")}>
          {optionLabel(ACTIVITY_TYPE_OPTIONS, activity.type)}
        </Detail>
        <Detail icon={TagIcon} label={t("activities.fields.status")}>
          <ActivityStatusBadge status={activity.status} />
        </Detail>
        <Detail
          icon={UserRoundArrowLeftIcon}
          label={t("activities.fields.assignedToId")}
        >
          <UserHoverCard user={activity.assignedTo} />
        </Detail>
        <Detail icon={LinkIcon} label={t("activities.fields.customerId")}>
          {activity.customer?.name ?? "—"}
        </Detail>
        <Detail icon={CalendarClockIcon} label={t("activities.fields.dueDate")}>
          {activity.dueDate ? (
            <LocalDate value={activity.dueDate} format="dateTime" />
          ) : (
            "—"
          )}
        </Detail>

        <Detail
          icon={CalendarClockIcon}
          label={t("activities.fields.completedAt")}
        >
          {activity.completedAt ? (
            <LocalDate value={activity.completedAt} format="dateTime" />
          ) : (
            "—"
          )}
        </Detail>
        <Detail
          icon={UserCheck2Icon}
          label={t("activities.fields.completedById")}
        >
          <UserHoverCard user={activity.completedBy} />
        </Detail>
        <Detail icon={TextIcon} label={t("activities.fields.notes")} wide>
          {activity.notes ? (
            <TextEditorContent html={activity.notes} className="font-normal" />
          ) : (
            "—"
          )}
        </Detail>
      </DetailSection>
      <DetailSection
        title={t("common.record.title")}
        defaultOpen={false}
        groupVariant="grid"
      >
        <Detail icon={FingerprintIcon} label={t("activities.fields.id")}>
          <div className="flex items-center gap-2">
            <code className="truncate font-sans text-xs">{activity.id}</code>
            <CopyButton variant="ghost" size="xs" value={String(activity.id)} />
          </div>
        </Detail>
        <Detail icon={CalendarPlusIcon} label={t("common.record.created")}>
          <LocalDate value={activity.createdAt} format="dateTime" />
        </Detail>
        <Detail icon={UserPlusIcon} label={t("common.record.createdBy")}>
          <UserHoverCard user={activity.createdBy} />
        </Detail>
        <Detail icon={HistoryIcon} label={t("common.record.updated")}>
          <LocalDate value={activity.updatedAt} format="dateTime" />
        </Detail>
        <Detail icon={UserPenIcon} label={t("common.record.updatedBy")}>
          <UserHoverCard user={activity.updatedBy} />
        </Detail>
      </DetailSection>
    </>
  );
}
