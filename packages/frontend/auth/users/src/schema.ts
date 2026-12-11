import { formOptions } from "@tanstack/react-form-nextjs";
import { z } from 'zod';
import {
  createUserBodySchema,
  updateUserBodySchema,
  USER_ROLES,
  type CreateUserBody,
  type UpdateUserBody,
  type UserRole,
} from "@dafne/contracts";
import { formSchema } from "@dafne/frontend-forms";
import type { UsersMessageKey } from "./messages/index.ts";
import type { UserDetail } from "./types.ts";

/** Form values: text fields as strings, the role from ROLE_OPTIONS. */
export type UserFormValues = Record<
  Exclude<keyof CreateUserBody, "role">,
  string
> & { role: UserRole, confirmPassword: string };

/** The form validates with the backend's own schema (same rules and messages). */
export const userSchema = formSchema<UserFormValues>()(
  createUserBodySchema.extend({
    confirmPassword: z.string()
  })
    .refine((v) => v.confirmPassword === v.password, { error: "users.validation.passwordMismatch", path: ["confirmPassword"] })
    .transform(({ confirmPassword: _, ...body}) => body)
);

/** The roles, for the form's select (labels are message keys). */
export const ROLE_OPTIONS = [
  { value: "user", label: "users.role.user" },
  { value: "backoffice", label: "users.role.backoffice" },
  { value: "salesrep", label: "users.role.salesrep" },
  { value: "admin", label: "users.role.admin" },
  { value: "super-admin", label: "users.role.super-admin" },
] satisfies { value: UserRole; label: UsersMessageKey }[];

export const userFormOpts = formOptions({
  defaultValues: {
    firstname: "",
    lastname: "",
    email: "",
    password: "",
    role: "user",
    confirmPassword: ""
  } satisfies UserFormValues as UserFormValues,
});

/** Edit form values: the names as strings, the role from ROLE_OPTIONS. */
export type UserEditValues = Record<
  Exclude<keyof UpdateUserBody, "role">,
  string
> & { role: UserRole };

/** The edit form validates with the backend's own schema (PUT /users/:id). */
export const userEditSchema = formSchema<UserEditValues>()(updateUserBodySchema);

/**
 * Edit form values for `user`. A role the form doesn't know (or several,
 * comma-separated) starts as the first known one, "user" when none.
 */
export function userEditFormOpts(user: UserDetail) {
  const role =
    (user.role ?? "")
      .split(",")
      .map((r) => r.trim())
      .find((r): r is UserRole => (USER_ROLES as readonly string[]).includes(r)) ?? "user";
  return formOptions({
    defaultValues: {
      firstname: user.firstname ?? "",
      lastname: user.lastname ?? "",
      role,
    } satisfies UserEditValues as UserEditValues,
  });
}
