import { NextResponse, type NextRequest } from "next/server";
import createMiddleware from "next-intl/middleware";
import { SESSION_COOKIES, signInUrl } from "@dafne/frontend-auth";
// ./env, not ./server: the proxy can't load next-intl/server.
import { APP_URL, AUTH_WEB_URL } from "@dafne/frontend-api/env";
import { routing } from "@/i18n/routing";

/** Clears an invalid session cookie; must run with or without a cookie. */
const SESSION_EXPIRED_PATH = "/session-expired";

/**
 * Picks the locale (cookie, then Accept-Language) and rewrites /customers to
 * /<locale>/customers. The URL in the browser doesn't change.
 */
const intl = createMiddleware(routing);

/**
 * Quick redirect based on whether a session cookie exists. The session is
 * still validated by the backend when a protected page renders.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  // Route handlers outside app/[locale]: no locale rewrite.
  if (pathname === SESSION_EXPIRED_PATH) {
    return NextResponse.next();
  }
  // Better Auth's API, proxied to the backend (next.config.ts).
  if (pathname.startsWith("/api/auth/")) {
    return NextResponse.next();
  }
  // The browser's telemetry (Grafana Faro), proxied to FARO_URL (next.config.ts),
  // signed in or not.
  if (pathname === "/telemetry") {
    return NextResponse.next();
  }

  // Signed out: to the central sign-in (apps/auth/web), which comes back to
  // this page. APP_URL, not request.url: behind the dev proxy, request.url
  // holds the address Next listens on.
  if (!SESSION_COOKIES.some((name) => request.cookies.has(name))) {
    return NextResponse.redirect(signInUrl(AUTH_WEB_URL, `${APP_URL}${pathname}${search}`));
  }
  return intl(request);
}

export const config = {
  // Skip Next internals and static files.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
