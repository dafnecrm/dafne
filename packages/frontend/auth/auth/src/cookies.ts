/** Session cookie set by Better Auth (see `cookiePrefix` in the backend). */
export const SESSION_COOKIES = [
  "dafne.session_token",
  "__Secure-dafne.session_token", // name used over HTTPS
];

/** The language cookie: the apps' proxies (next-intl) pick the locale from it. */
export const LOCALE_COOKIE = "NEXT_LOCALE";

/** A year, in seconds: how long the chosen language is kept. */
const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

/**
 * The language cookie's attributes, for next-intl's `routing.localeCookie`.
 * With `domain` (the apps' parent domain, COOKIE_DOMAIN) every app under it
 * shares the language; without, it stays on this host.
 */
export function localeCookie(domain?: string) {
  return {
    name: LOCALE_COOKIE,
    sameSite: "lax" as const,
    maxAge: LOCALE_COOKIE_MAX_AGE,
    ...(domain ? { domain } : {}),
  };
}

/**
 * The `document.cookie` writes that save `locale`, in order. With `domain`,
 * the first one drops this host's own cookie (set before, without a domain):
 * the browser would send both, and it could win over the shared one.
 */
export function localeCookieWrites(locale: string, domain?: string): string[] {
  const cookie = `${LOCALE_COOKIE}=${encodeURIComponent(locale)}; path=/; max-age=${LOCALE_COOKIE_MAX_AGE}; samesite=lax`;
  if (!domain) {
    return [cookie];
  }
  return [`${LOCALE_COOKIE}=; path=/; max-age=0`, `${cookie}; domain=${domain}`];
}
