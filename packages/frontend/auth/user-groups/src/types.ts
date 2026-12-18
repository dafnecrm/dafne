import type * as contracts from "@dafne/contracts";
import type { Json, Permission } from "@dafne/contracts";

/*
 * API types come from the backend's contracts (dates arrive as strings,
 * hence Json<...>), so they can't drift from what the backend returns.
 * The groups and their members come from apps/auth/api; what a group can do
 * in each app from that app's API.
 */
export type ListedUserGroup = Json<contracts.ListedUserGroup>;
export type UserGroupsList = Json<contracts.UserGroupsList>;
/** A group of the signed-in user (apps/auth/api's GET /me/user-groups). */
export type MyUserGroup = Json<contracts.MyUserGroup>;
/** A group's permissions, by app (its name in app_access, e.g. sales). */
export type PermissionsByApp = Record<string, Permission[]>;

/** A group (apps/auth/api) with its permissions in each app. */
export type UserGroupDetail = Json<contracts.UserGroupDetail> & {
  permissions: PermissionsByApp;
};
