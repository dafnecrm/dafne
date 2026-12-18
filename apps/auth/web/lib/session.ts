import { createSessionHelpers } from "@dafne/frontend-auth/server";
import { APP_URL, AUTH_URL } from "@dafne/frontend-api/server";

export { isAdmin, isSuperAdmin, type User } from "@dafne/frontend-auth";

/** The signed-in user (or null) and the guard for protected pages. */
export const { getCurrentUser, requireUser } = createSessionHelpers({
  // Sessions are apps/auth/api's (shared by every app).
  backendUrl: AUTH_URL,
  appUrl: APP_URL,
  // No `app`: this is every app's sign-in, any signed-in user gets in.
});
