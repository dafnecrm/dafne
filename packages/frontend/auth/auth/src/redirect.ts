/*
 * The central sign-in (apps/auth/web) and the apps send each other there
 * and back: an app sends a signed-out user to `<auth-web>/sign-in?redirect=
 * <the page they asked for>`, and auth-web goes back to it once they are
 * signed in. The return URL comes from the query string, so auth-web
 * follows it only to the apps' hosts: anything else would make it an open
 * redirect.
 */

/** The query parameter holding the URL to go back to. */
export const REDIRECT_PARAM = "redirect";

/**
 * A comma-separated host list (`*.dafne.localhost,sales.cliente.it`, the
 * syntax of AUTH_ALLOWED_HOSTS), as an array.
 */
export const parseHosts = (value: string | undefined) =>
  (value ?? "")
    .split(",")
    .map((host) => host.trim().toLowerCase())
    .filter(Boolean);

/**
 * Whether `host` (`sales-web.dafne.localhost`, `localhost:4000`) matches
 * `pattern`: equal, or with `*.` any subdomain of the rest (not the rest
 * itself). A pattern with a port matches that port only; one without, any.
 */
function hostMatches(pattern: string, hostname: string, host: string) {
  const target = pattern.includes(":") ? host : hostname;
  if (pattern.startsWith("*.")) {
    return target.endsWith(pattern.slice(1));
  }
  return target === pattern;
}

/**
 * Whether `url` is an absolute http(s) URL on one of `allowedHosts`. Relative
 * URLs, other schemes (`javascript:`) and protocol-relative ones (`//x`)
 * are refused: a relative path is auth-web's own, never an app's.
 */
export function isAllowedRedirect(url: string | null | undefined, allowedHosts: string[]): url is string {
  if (!url || !/^https?:\/\//i.test(url)) {
    return false;
  }
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  // No credentials in a return URL (https://user@host is a phishing trick).
  if (parsed.username || parsed.password) {
    return false;
  }
  const hostname = parsed.hostname.toLowerCase();
  const host = parsed.host.toLowerCase();
  return allowedHosts.some((pattern) => hostMatches(pattern, hostname, host));
}

/**
 * `path` on auth-web, with `returnTo` as its redirect parameter (e.g. its
 * admin pages, /admin/users, linked from the apps' sidebars).
 */
export function authWebUrl(authWeb: string, path: string, returnTo?: string) {
  const url = new URL(path, authWeb);
  if (returnTo) {
    url.searchParams.set(REDIRECT_PARAM, returnTo);
  }
  return url.toString();
}

/** auth-web's sign-in, going back to `returnTo` once signed in. */
export const signInUrl = (authWeb: string, returnTo?: string) => authWebUrl(authWeb, "/sign-in", returnTo);

/** auth-web's account page, with a way back to `returnTo`. */
export const accountUrl = (authWeb: string, returnTo?: string) => authWebUrl(authWeb, "/account", returnTo);

/** auth-web's change of password, with a way back to `returnTo`. */
export const passwordUrl = (authWeb: string, returnTo?: string) =>
  authWebUrl(authWeb, "/account/password", returnTo);
