import { z } from 'zod';
import {
  pageQuery,
  requiredText,
  SORT_DIRECTIONS,
  optionalText,
  optionalDate,
  optionalId,
  type Page,
} from './common.ts';
import { msg } from './messages/index.ts';
import { UserInfo } from './users.ts';

/* ---------- Requests ---------- */

/** Values of activity type. */
export const ACTIVITY_TYPES = ['call', 'email', 'meeting', 'task'] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];

/** Values of activity status. */
export const ACTIVITY_STATUSES = ['open', 'closed'] as const;
export type ActivityStatus = (typeof ACTIVITY_STATUSES)[number];

/** Body of POST /activities/:id/status: the status to move the activity to. */
export const activityStatusBodySchema = z.strictObject({
  status: z.enum(ACTIVITY_STATUSES, { error: msg('activities.status.required') }),
});
export type ActivityStatusBody = z.output<typeof activityStatusBodySchema>;

/**
 * Body of POST /activities and PUT /activities/:id. PUT replaces the
 * whole activity: omitted optional fields are cleared.
 */
export const activityBodySchema = z.strictObject({
  name: requiredText(255, msg('activities.name.required')),
  type: z.enum(ACTIVITY_TYPES, { error: msg('activities.type.required') }),
  dueDate: optionalDate(msg('common.date.invalid')),
  notes: optionalText(z.string().max(65535)),
  /**
   * Moved by the state machine (ACTIVITY_STATES), not written with the
   * fields: a new activity is open, and another status is a status change.
   */
  status: z.enum(ACTIVITY_STATUSES, { error: msg('activities.status.required') }).optional(),
  customerId: optionalId(msg('activities.customerId.required')),
  assignedToId: optionalText(z.string().max(36)),
});

/** What a client sends: blank optional fields may be "", null or missing. */
export type ActivityBodyInput = z.input<typeof activityBodySchema>;
/** What the backend gets after validation: blanks are null. */
export type ActivityBody = z.output<typeof activityBodySchema>;

/** Activity fields the list can be sorted by. */
export const ACTIVITY_SORT_FIELDS = ['id', 'name', 'type', 'dueDate', 'completedAt', 'status', 'createdAt', 'updatedAt'] as const;
export type ActivitySortField = (typeof ACTIVITY_SORT_FIELDS)[number];

/**
 * Activity fields the list can be filtered by, each a query param of
 * its own. Filters combine with AND and match text the field contains
 * (the id matches exactly).
 */
export const ACTIVITY_FILTER_FIELDS = ['id', 'name', 'type', 'status', 'completedById', 'customerId', 'assignedToId'] as const;
export type ActivityFilterField = (typeof ACTIVITY_FILTER_FIELDS)[number];

/** Query string of GET /activities. Deleted activities are never listed. */
export const listActivitiesQuerySchema = z.strictObject({
  ...pageQuery,
  id: z
      .string()
      .regex(/^\s*\d{0,9}\s*$/)
      .optional(),
  name: z.string().max(255).optional(),
  type: z.enum(ACTIVITY_TYPES).optional(),
  status: z.enum(ACTIVITY_STATUSES).optional(),
  completedById: z.string().max(36).optional(),
  customerId: z.string().regex(/^\s*\d{0,9}\s*$/).optional(),
  assignedToId: z.string().max(36).optional(),
  /** Defaults to id. */
    sortBy: z.enum(ACTIVITY_SORT_FIELDS).optional(),
  /** Defaults to desc. */
    sortDirection: z.enum(SORT_DIRECTIONS).optional(),
});
export type ListActivitiesQuery = z.output<typeof listActivitiesQuerySchema>;

/* ---------- Responses (dates as Date; clients get Json<T>) ---------- */

export interface ActivityCustomer {
  name: string;
}

/** A activity in GET /activities. */
export interface ListedActivity {
  id: number;
  name: string;
  type: ActivityType;
  dueDate: Date | null;
  completedAt: Date | null;
  status: ActivityStatus;
  completedById: string | null;
  customerId: number | null;
  customer?: ActivityCustomer | null,
  assignedToId: string | null;
  assignedTo?: UserInfo | null;
  createdAt: Date;
  updatedAt: Date;
}

/** Response of GET /activities. */
export type ActivitiesList = Page<ListedActivity>;

/** Response of GET /activities/:id, POST /activities and PUT /activities/:id. */
export interface ActivityDetail extends ListedActivity {
  createdBy: UserInfo | null;
  updatedBy: UserInfo | null;
  completedBy: UserInfo | null;
  notes: string | null;
  /** Always null: deleted activities aren't returned. */
  deletedAt: Date | null;
  /**
   * The statuses it can move to from `status`, as the state machine allows
   * (its guards may still refuse one). Empty when `status` is final.
   */
  nextStatuses: ActivityStatus[];
}
