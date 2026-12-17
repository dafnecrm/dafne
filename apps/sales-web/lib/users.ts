import { defineUsersTable } from "@dafne/frontend-users";

/*
 * This app's configuration of @dafne/frontend-users: its tables (path,
 * links) and the fields it hides, one of each per resource, added by
 * `dafne g frontend-resource`. A hidden field, e.g.
 * `hiddenFields<CustomerDetail>(["assignedToId"])`, is left out of the
 * table, the detail and the form (<HiddenFields>).
 */

/** This app's users table (@dafne/frontend-users), on /admin/users. */
export const usersTable = defineUsersTable({ path: "/admin/users" });
