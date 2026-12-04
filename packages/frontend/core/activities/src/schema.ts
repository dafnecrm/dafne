import { formOptions } from "@tanstack/react-form-nextjs";
import {
  activityBodySchema,
  UserRole,
  type ActivityBody,
  type ActivityStatus,
  type ActivityType,
} from "@dafne/contracts";
import { formSchema } from "@dafne/frontend-forms";
import type { ActivityDetail, UserWithRole } from "./types";
import { type ActivitiesMessageKey } from "./messages/index.ts";
import { CircleCheckIcon, CircleIcon, type LucideIcon } from "lucide-react";

/**
 * Form values: every field is text, "" when blank, but `type` and
 * `status` (selects, STATUS_OPTIONS). Keys follow the contract. Closing
 * and reopening are also actions of their own, through the state machine.
 */
export type ActivityFormValues = Record<
  Exclude<keyof ActivityBody, "type" | "status">,
  string
> & {
  type: ActivityType;
  status: ActivityStatus;
};

/**
 * The form validates with the backend's own schema (same rules and
 * messages), which turns "" in optional fields into null.
 */
export const activitySchema =
  formSchema<ActivityFormValues>()(activityBodySchema);

/** Labels of the type values: the list's (activity-type-options.ts), under the name the form sync looks for. */
export { ACTIVITY_TYPE_OPTIONS as TYPE_OPTIONS } from "./activity-type-options.ts";

/** Labels (message keys) of the status values: the form's, the list's (filter, column) and the badge's. */
export const STATUS_OPTIONS = [
  { value: "open", label: "activities.status.open" },
  { value: "closed", label: "activities.status.closed" },
] satisfies { value: ActivityStatus; label: ActivitiesMessageKey }[];

/**
 * Icon of each status, shown next to its label (the badge). Not in the
 * plain-data options: components can't be passed from a server page to a
 * client component, so each reads the icons itself.
 */
export const STATUS_ICONS: Record<ActivityStatus, LucideIcon> = {
  open: CircleIcon,
  closed: CircleCheckIcon,
};

/** Statuses an activity can be edited from. Whether it can be closed or reopened comes from its `nextStatuses` (the state machine). */
export const EDITABLE_STATUSES: ReadonlySet<ActivityStatus> =
  new Set<ActivityStatus>(["open"]);

/** Form values for a new activity, or for editing `activity`. */
export function activityFormOpts(
  user: UserWithRole,
  activity?: ActivityDetail,
) {
  const defaultUserRoles: UserRole[] = ["backoffice", "salesrep"];
  return formOptions({
    defaultValues: {
      name: activity?.name ?? "",
      type: activity?.type ?? "email",
      notes: activity?.notes ?? "",
      dueDate: activity?.dueDate ?? "",
      status: activity?.status ?? "open",
      assignedToId:
        activity?.assignedToId ??
        (defaultUserRoles.includes(user.role as UserRole) ? user.id : ""),
      customerId: activity?.customerId?.toString() ?? "",
    } satisfies ActivityFormValues as ActivityFormValues,
  });
}
