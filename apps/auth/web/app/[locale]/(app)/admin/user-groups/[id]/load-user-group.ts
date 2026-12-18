import { notFound } from "next/navigation";
import { BackendError } from "@dafne/frontend-api";
import { getUserGroup } from "@dafne/frontend-user-groups/server";
import { requireUser } from "@/lib/session";
import { userGroupApps } from "@/lib/user-groups";

/**
 * The user group for a page, with its permissions in every app
 * (userGroupApps), or the 404 page if missing or deleted.
 */
export async function loadUserGroup(id: string) {
  await requireUser();
  try {
    return await getUserGroup(id, userGroupApps());
  } catch (error) {
    if (error instanceof BackendError && error.status === 404) {
      notFound();
    }
    throw error;
  }
}
