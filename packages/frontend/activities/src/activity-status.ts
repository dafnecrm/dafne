import { ActivityStatus } from "@dafne/contracts";
import { ActivitiesMessageKey } from "./messages/en";
import { CircleCheckIcon, CircleIcon, type LucideIcon } from "lucide-react";

/**
 * Labels (message keys) of the status values. Plain data only: the table
 * config carries them from the server page to the client table, so no
 * icons here (components can't be passed to Client Components); those
 * are in `components/activities-table.tsx`.
 */
export const ACTIVITY_STATUS_OPTIONS = [
  { value: "open", label: "activities.status.open" },
  { value: "closed", label: "activities.status.closed" },
] satisfies { value: ActivityStatus; label: ActivitiesMessageKey }[];

/**
 * Icon of each status, shown next to its label. Not in the plain-data
 * options (`activity-status-options.ts`): components can't be passed from
 * the server page to the client table. No "use client" here, so server
 * components (the detail) get the icons themselves.
 */
export const ACTIVITY_STATUS_ICONS: Record<ActivityStatus, LucideIcon> = {
  open: CircleIcon,
  closed: CircleCheckIcon,
};

/**
 * Statuses an activity can be edited from. Whether it can be closed or
 * reopened comes from its `nextStatuses` (the state machine).
 */
export const ACTIVITY_EDITABLE_STATUSES: Set<ActivityStatus> = new Set(["open"]);