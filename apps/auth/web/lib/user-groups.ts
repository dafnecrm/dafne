import { APP_API_URLS } from "@dafne/frontend-api/env";
import { defineUserGroupsTable } from "@dafne/frontend-user-groups";
import { getPermissionCatalogs } from "@dafne/frontend-user-groups/server";

/*
 * This app's configuration of @dafne/frontend-user-groups: its tables (path,
 * links) and the fields it hides, one of each per resource, added by
 * `dafne g frontend-resource`. A hidden field, e.g.
 * `hiddenFields<CustomerDetail>(["assignedToId"])`, is left out of the
 * table, the detail and the form (<HiddenFields>).
 */

/** This app's user groups table (@dafne/frontend-user-groups), on /admin/user-groups. */
export const userGroupsTable = defineUserGroupsTable({ path: "/admin/user-groups" });

/**
 * The apps whose part of the groups' permissions these pages edit: those
 * with an API in APP_API_URLS (each serves /user-groups/:id/permissions).
 * Server only: the browser has no environment.
 */
export const userGroupApps = () => Object.keys(APP_API_URLS);

/**
 * What a group can be given in each of userGroupApps (their APIs' GET
 * /permissions): the form's grids. Server only.
 */
export const userGroupCatalogs = () => getPermissionCatalogs(userGroupApps());
