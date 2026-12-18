import { defineActivitiesTable } from "@dafne/frontend-activities";

/*
 * This app's configuration of @dafne/frontend-activities: its tables (path,
 * links) and the fields it hides, one of each per resource, added by
 * `dafne g frontend-resource`. A hidden field, e.g.
 * `hiddenFields<CustomerDetail>(["assignedToId"])`, is left out of the
 * table, the detail and the form (<HiddenFields>).
 */

/** This app's activities table (@dafne/frontend-activities), on /activities. */
export const activitiesTable = defineActivitiesTable({ path: "/activities" });
