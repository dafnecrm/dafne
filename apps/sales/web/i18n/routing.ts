import { defineRouting } from "next-intl/routing";
import { localeCookie } from "@dafne/frontend-auth";
// ./env, not ./server: the proxy can't load next-intl/server.
import { COOKIE_DOMAIN } from "@dafne/frontend-api/env";

/**
 * Supported languages. The locale is never in the URL: the proxy rewrites
 * /customers to /it/customers internally, picking the language from the
 * NEXT_LOCALE cookie, else the browser's Accept-Language, else the default.
 * The cookie is on COOKIE_DOMAIN, when set: the language is the same in
 * every app under it (apps/auth/web's included).
 * Pages are prerendered once per locale (generateStaticParams in
 * app/[locale]/layout.tsx).
 */
export const routing = defineRouting({
  locales: ["en", "it"],
  defaultLocale: "en",
  localePrefix: "never",
  // No alternate <link> headers: the URLs are the same in every language.
  alternateLinks: false,
  localeCookie: localeCookie(COOKIE_DOMAIN),
});

export type AppLocale = (typeof routing.locales)[number];
