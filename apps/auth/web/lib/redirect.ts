import { isAllowedRedirect, parseHosts } from "@dafne/frontend-auth";

/*
 * Where auth-web may send users back to: the apps' hosts. The apps link here
 * with `?redirect=<their page>` (signInUrl, accountUrl); auth-web follows it
 * only through safeRedirect, so it can't be used as an open redirect.
 */

/** The apps' hosts (REDIRECT_HOSTS, the syntax of AUTH_ALLOWED_HOSTS). */
const REDIRECT_HOSTS = parseHosts(process.env.REDIRECT_HOSTS ?? "*.dafne.localhost");

/** `url` when it is on one of the apps' hosts, else null. */
export const safeRedirect = (url: string | null | undefined) =>
  isAllowedRedirect(url, REDIRECT_HOSTS) ? url : null;
