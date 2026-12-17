import { defineUserGroupsTable } from "@dafne/frontend-user-groups";

/*
 * This app's configuration of @dafne/frontend-user-groups: its tables (path,
 * links) and the fields it hides, one of each per resource, added by
 * `dafne g frontend-resource`. A hidden field, e.g.
 * `hiddenFields<CustomerDetail>(["assignedToId"])`, is left out of the
 * table, the detail and the form (<HiddenFields>).
 */

/** This app's user groups table (@dafne/frontend-user-groups), on /admin/user-groups. */
export const userGroupsTable = defineUserGroupsTable({ path: "/admin/user-groups" });
