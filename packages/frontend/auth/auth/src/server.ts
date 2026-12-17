import { createAuthClient } from "better-auth/client";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import type { User } from "./client.ts";
import { canUseApp } from "./index.ts";
import { authPlugins } from "./plugins.ts";

export interface SessionHelpersOptions {
  /** Base URL of the backend (Better Auth runs there). */
  backendUrl: string;
  /**
   * Public URL of the app, sent as `Origin` so Better Auth's CSRF check
   * accepts requests that carry the session cookie.
   */
  appUrl: string;
  /** Route that clears an invalid session cookie, then goes to sign-in. */
  expiredPath?: string;
  /**
   * This app's name in app_access (APP_NAME, e.g. sales): requireUser()
   * sends the users who can't use it to `noAccessPath`. Without it, any
   * signed-in user gets in.
   */
  app?: string;
  /** Page telling a signed-in user they can't use this app. */
  noAccessPath?: string;
}

/** Session helpers for Server Components, route handlers and actions. */
export function createSessionHelpers({
  backendUrl,
  appUrl,
  expiredPath = "/session-expired",
  app,
  noAccessPath = "/no-access",
}: SessionHelpersOptions) {
  // Calls the backend directly, forwarding the browser's cookies.
  const serverAuthClient = createAuthClient({
    baseURL: backendUrl,
    plugins: authPlugins(),
  });

  /**
   * Returns the signed-in user, or null. The backend validates the session
   * cookie. Deduplicated per request.
   */
  const getCurrentUser = cache(async (): Promise<User | null> => {
    const cookie = (await headers()).get("cookie");
    if (!cookie) {
      return null;
    }

    // Request time only: Better Auth's client reads Date.now() before the
    // call, which Next refuses while prerendering (headers() isn't enough).
    await connection();
    const { data, error } = await serverAuthClient.getSession({
      fetchOptions: { headers: { cookie, origin: appUrl }, cache: "no-store" },
    });
    // A failed check is not "signed out": don't let an outage clear sessions.
    if (error) {
      throw new Error(`Session check failed (${error.status}): ${error.message}`);
    }
    return data?.user ?? null;
  });

  /**
   * Returns the signed-in user. Otherwise clears the (invalid) session
   * cookie and redirects to the sign-in page, via `expiredPath`. A user
   * who can't use `app` (not in their app_access, not a global admin) goes
   * to `noAccessPath`: the session is shared by every app, so they stay
   * signed in to theirs.
   */
  async function requireUser(): Promise<User> {
    const user = await getCurrentUser();
    if (!user) {
      redirect(expiredPath);
    }
    if (app && !canUseApp(user, app)) {
      redirect(noAccessPath);
    }
    return user;
  }

  return { getCurrentUser, requireUser };
}
