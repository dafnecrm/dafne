"use client";

import { useSearchParams } from "next/navigation";
import { REDIRECT_PARAM } from "@dafne/frontend-auth";

/*
 * The page of an app to go back to (`?redirect=`), carried along the
 * sign-in's steps (sign-in → two-factor, sign-up → verify-email → its
 * link) and the account's pages. Unchecked here: leaving auth-web always
 * goes through /continue, which follows it only to the apps' hosts.
 */

/** Where /continue sends the user: the app's page, or this app's home. */
export const CONTINUE_PATH = "/continue";

/** `path` with `redirect` in its query string (none: `path` as it is). */
export function withReturnTo(path: string, returnTo: string | null) {
  if (!returnTo) {
    return path;
  }
  const [base, query = ""] = path.split("?");
  const params = new URLSearchParams(query);
  params.set(REDIRECT_PARAM, returnTo);
  return `${base}?${params.toString()}`;
}

/** The current page's return URL, and helpers that keep it. Needs <Suspense>. */
export function useReturnTo() {
  const returnTo = useSearchParams().get(REDIRECT_PARAM);
  return {
    returnTo,
    /** `path` of this app, keeping the return URL. */
    withReturnTo: (path: string) => withReturnTo(path, returnTo),
    /**
     * Leaves for the app (or goes home): a full navigation, so the app, on
     * another origin, loads with the new session cookie.
     */
    continueToApp: () => window.location.assign(withReturnTo(CONTINUE_PATH, returnTo)),
  };
}
