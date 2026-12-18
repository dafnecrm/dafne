"use server";

import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { BackendError, authFetch } from "@dafne/frontend-api/server";
import type { ChangesPage } from "@dafne/frontend-changelog";
import { userEditSchema, userSchema, type UserEditValues, type UserFormValues } from "./schema.ts";
import { listUserChanges } from "./server.ts";
import {
  securitySettingsSchema,
  setUserAppsBodySchema,
  setUserTwoFactorBodySchema,
  type SetUserAppsBodyInput,
  type SecuritySettingsBodyInput,
  type SetUserTwoFactorBodyInput,
} from "@dafne/contracts";
import type { SecuritySettings, UserDetail, UserOption, UserRole } from "./types.ts";

/*
 * User mutations. The backend checks the session (forwarded by
 * authFetch) and the admin role on every call, since these can be
 * invoked by any POST.
 */

export interface ActionError {
  error: string;
  /** The backend's HTTP status, when it answered with an error. */
  status?: number;
  /** The contract key of the backend's message (see setServerError). */
  messageKey?: string;
}

async function actionError(error: unknown): Promise<ActionError> {
  if (!(error instanceof BackendError)) {
    throw error;
  }
  const t = await getTranslations();
  if (error.status === 401) {
    return { error: t("common.errors.sessionExpired"), status: error.status };
  }
  if (error.status === 403) {
    return { error: t("users.adminsOnly"), status: error.status };
  }
  // 409 (email taken) and 400 carry a message meant for the user, translated by the backend.
  return {
    error: error.message || t("common.errors.generic"),
    status: error.status,
    messageKey: error.body.messageKey,
  };
}

/**
 * Creates a user with the password the admin picked (the backend emails
 * them a verification link), then opens their page (`<path>/<id>`, `path`
 * being the app's users list). Returns an error message when it fails.
 */
export async function createUser(values: UserFormValues, path: string): Promise<ActionError> {
  // Any POST can call this: only redirect within the app.
  if (!/^\/[\w/-]*$/.test(path)) {
    throw new Error(`Invalid path: ${path}`);
  }
  const parsed = userSchema.safeParse(values);
  if (!parsed.success) {
    return { error: (await getTranslations())("common.errors.invalid"), status: 400 };
  }

  let id: string;
  try {
    const res = await authFetch("/users", {
      method: "POST",
      body: JSON.stringify(parsed.data),
    });
    id = ((await res.json()) as UserDetail).id;
  } catch (error) {
    return await actionError(error);
  }
  // Outside the try: redirect works by throwing.
  redirect(`${path}/${encodeURIComponent(id)}`);
}

/**
 * Replaces the names and role of the user `id`, then opens their page
 * (`<path>/<id>`, `path` being the app's users list). Returns an error
 * message when it fails (403 with the backend's reason, e.g. only a
 * super-admin changes a super-admin).
 */
export async function updateUser(
  id: string,
  values: UserEditValues,
  path: string,
): Promise<ActionError> {
  // Any POST can call this: only redirect within the app.
  if (!/^\/[\w/-]*$/.test(path)) {
    throw new Error(`Invalid path: ${path}`);
  }
  const parsed = userEditSchema.safeParse(values);
  if (!parsed.success) {
    return { error: (await getTranslations())("common.errors.invalid"), status: 400 };
  }
  try {
    await authFetch(`/users/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: JSON.stringify(parsed.data),
    });
  } catch (error) {
    if (error instanceof BackendError && error.status === 403 && error.message) {
      return { error: error.message, status: 403, messageKey: error.body.messageKey };
    }
    return await actionError(error);
  }
  // Outside the try: redirect works by throwing.
  redirect(`${path}/${encodeURIComponent(id)}`);
}

/**
 * Calls apps/auth/api for an admin action on a user: null when it worked,
 * else an error message (the backend's reason for 400 and 403, e.g.
 * acting on yourself or on a super-admin).
 */
async function userAction(path: string, init: RequestInit): Promise<ActionError | null> {
  try {
    await authFetch(path, init);
    return null;
  } catch (error) {
    if (error instanceof BackendError && (error.status === 400 || error.status === 403) && error.message) {
      return { error: error.message, status: error.status, messageKey: error.body.messageKey };
    }
    return await actionError(error);
  }
}

/** Deletes the user `id` for good. */
export async function deleteUser(id: string): Promise<ActionError | null> {
  return userAction(`/users/${encodeURIComponent(id)}`, { method: "DELETE" });
}

/**
 * Bans the user `id` (`reason` for admins, blank for none): they can't
 * sign in until unbanned, and their sessions end.
 */
export async function banUser(id: string, reason: string): Promise<ActionError | null> {
  return userAction(`/users/${encodeURIComponent(id)}/ban`, {
    method: "POST",
    body: JSON.stringify({ reason: reason.slice(0, 255) }),
  });
}

/** Lifts the ban of the user `id`. */
export async function unbanUser(id: string): Promise<ActionError | null> {
  return userAction(`/users/${encodeURIComponent(id)}/unban`, {
    method: "POST",
    body: "{}",
  });
}

/**
 * Sets the two-factor authentication of the user `id`: on or off, the
 * channels they may use, whether they may trust a device
 * (PUT /users/:id/two-factor).
 */
export async function setUserTwoFactor(id: string, values: SetUserTwoFactorBodyInput): Promise<ActionError | null> {
  const parsed = setUserTwoFactorBodySchema.safeParse(values);
  if (!parsed.success) {
    return { error: (await getTranslations())("common.errors.invalid"), status: 400 };
  }
  return userAction(`/users/${encodeURIComponent(id)}/two-factor`, {
    method: "PUT",
    body: JSON.stringify(parsed.data),
  });
}

/**
 * Replaces the apps the user `id` can use, with their role in each
 * (PUT /users/:id/apps).
 */
export async function setUserApps(id: string, values: SetUserAppsBodyInput): Promise<ActionError | null> {
  const parsed = setUserAppsBodySchema.safeParse(values);
  if (!parsed.success) {
    return { error: (await getTranslations())("common.errors.invalid"), status: 400 };
  }
  return userAction(`/users/${encodeURIComponent(id)}/apps`, {
    method: "PUT",
    body: JSON.stringify(parsed.data),
  });
}

/** The apps an admin can give a user (GET /users/apps: APPS of apps/auth/api), or an error. */
export async function listKnownApps(): Promise<string[] | ActionError> {
  try {
    return (await (await authFetch("/users/apps")).json()) as string[];
  } catch (error) {
    return await actionError(error);
  }
}

/** Removes one of the user's passkeys (a lost device). */
export async function removeUserPasskey(id: string, passkeyId: string): Promise<ActionError | null> {
  return userAction(`/users/${encodeURIComponent(id)}/passkeys/${encodeURIComponent(passkeyId)}`, {
    method: "DELETE",
  });
}

/** Saves the sign-in's security settings (global admins): the saved ones, or an error. */
export async function saveSecuritySettings(
  values: SecuritySettingsBodyInput,
): Promise<SecuritySettings | ActionError> {
  const parsed = securitySettingsSchema.safeParse(values);
  if (!parsed.success) {
    return { error: (await getTranslations())("common.errors.invalid"), status: 400 };
  }
  try {
    const res = await authFetch("/security-settings", { method: "PUT", body: JSON.stringify(parsed.data) });
    return (await res.json()) as SecuritySettings;
  } catch (error) {
    if (error instanceof BackendError && error.status === 400 && error.message) {
      return { error: error.message, status: 400, messageKey: error.body.messageKey };
    }
    return await actionError(error);
  }
}

/**
 * A page of the user's change log, for its history sheet (a client
 * component: authFetch only runs on the server).
 */
export async function getUserChanges(
  id: string,
  query: { limit: number; offset: number },
): Promise<ChangesPage | ActionError> {
  try {
    return await listUserChanges(id, query);
  } catch (error) {
    return await actionError(error);
  }
}

/**
 * The users whose name contains `search` (all when blank), by name, only
 * those with one of `roles` when given, never banned ones:
 * the first `limit`, for a picker that searches as the user types
 * (UserSelect). Any signed-in user (GET /users/options, apps/auth/api).
 */
export async function searchUserOptions({
  search = "",
  roles,
  limit = 20,
}: {
  search?: string;
  roles?: readonly UserRole[];
  limit?: number;
}): Promise<UserOption[]> {
  const query = new URLSearchParams({
    // The backend allows up to 100.
    limit: String(Math.min(Math.max(limit, 1), 100)),
  });
  if (search.trim()) {
    query.set("search", search.trim());
  }
  if (roles?.length) {
    query.set("roles", roles.join(","));
  }
  const res = await authFetch(`/users/options?${query}`);
  return res.json();
}

/**
 * The user with this `id`, for a picker that already has a value (e.g.
 * editing an activity); null when they don't exist.
 */
export async function getUserOption(id: string): Promise<UserOption | null> {
  try {
    const res = await authFetch(`/users/options/${encodeURIComponent(id)}`);
    return (await res.json()) as UserOption;
  } catch (error) {
    if (error instanceof BackendError && error.status === 404) {
      return null;
    }
    throw error;
  }
}
