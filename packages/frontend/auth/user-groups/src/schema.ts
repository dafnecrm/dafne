import { formOptions } from "@tanstack/react-form-nextjs";
import { z } from "zod";
import {
  groupPermissionsBodySchema,
  userGroupBodySchema,
  type GroupPermissionsBody,
  type Permission,
  type UserGroupBody,
} from "@dafne/contracts";
import type { UserOption } from "./actions.ts";
import type { PermissionsByApp, UserGroupDetail } from "./types.ts";

/**
 * Form values: text fields as strings ("" when blank), the members as the
 * users the picker shows (with name and email for their chips).
 */
export interface UserGroupFormValues {
  name: string;
  description: string;
  members: UserOption[];
  /** By app: one grid each. */
  permissions: Record<string, Permission[]>;
}

/**
 * Validates the values as the backends do (their own schemas and messages),
 * the members as their ids: the output is the bodies to send, the group's
 * (apps/auth/api) and its permissions in each app (that app's API).
 */
export const userGroupSchema = z
  .object({
    name: z.string(),
    description: z.string(),
    members: z.array(z.object({ id: z.string(), name: z.string(), email: z.string(), role: z.string() })),
    permissions: z.record(z.string(), z.array(z.string())),
  })
  .transform(({ members, permissions, ...values }, ctx) => {
    const group = userGroupBodySchema.safeParse({ ...values, memberIds: members.map((m) => m.id) });
    const granted = Object.entries(permissions).map(
      ([app, list]) => [app, groupPermissionsBodySchema.safeParse({ permissions: list })] as const,
    );
    if (group.success && granted.every(([, result]) => result.success)) {
      return {
        group: group.data,
        permissions: Object.fromEntries(granted.map(([app, result]) => [app, result.data!])),
      };
    }
    for (const issue of group.error?.issues ?? []) {
      const path = issue.path[0] === "memberIds" ? ["members"] : issue.path;
      ctx.addIssue({ code: "custom", message: issue.message, path: path as PropertyKey[] });
    }
    for (const [app, result] of granted) {
      for (const issue of result.error?.issues ?? []) {
        ctx.addIssue({ code: "custom", message: issue.message, path: ["permissions", app] });
      }
    }
    return z.NEVER;
  }) as z.ZodType<UserGroupBodies, UserGroupFormValues>;

/** What saving a group sends: to apps/auth/api, then to each app's API. */
export interface UserGroupBodies {
  group: UserGroupBody;
  /** By app. */
  permissions: Record<string, GroupPermissionsBody>;
}

/**
 * Form values for a new user group, or for editing `userGroup`: one
 * permissions grid per app of `catalogs` (what each app's API lets a group
 * be given, getPermissionCatalogs). A permission outside its app's catalog
 * is dropped, so saving removes it.
 */
export function userGroupFormOpts(catalogs: PermissionsByApp, userGroup?: UserGroupDetail) {
  return formOptions({
    defaultValues: {
      name: userGroup?.name ?? "",
      description: userGroup?.description ?? "",
      members: userGroup?.members ?? [],
      permissions: Object.fromEntries(
        Object.entries(catalogs).map(([app, catalog]) => [
          app,
          (userGroup?.permissions[app] ?? []).filter((permission) => catalog.includes(permission)),
        ]),
      ),
    } satisfies UserGroupFormValues as UserGroupFormValues,
  });
}
