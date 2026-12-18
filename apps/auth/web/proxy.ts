import { NextResponse, type NextRequest } from "next/server";
import createMiddleware from "next-intl/middleware";
// ./env, not ./server: the proxy can't load next-intl/server.
import { APP_URL } from "@dafne/frontend-api/env";
import { REDIRECT_PARAM, SESSION_COOKIES } from "@dafne/frontend-auth";
import { routing } from "@/i18n/routing";

/** The sign-in's steps: for signed-out users. */
const PUBLIC_PATHS = ["/sign-in", "/sign-up", "/verify-email", "/two-factor"];
/** Route handlers outside app/[locale], signed in or not, no locale rewrite. */
const ROUTE_HANDLERS = ["/session-expired", "/continue"];

/**
 * Picks the locale (cookie, then Accept-Language) and rewrites /account to
 * /<locale>/account. The URL in the browser doesn't change.
 */
const intl = createMiddleware(routing);

/**
 * A redirect within this app, keeping the return URL (`?redirect=`). On
 * APP_URL, not request.url: behind the dev proxy, request.url holds the
 * address Next listens on. Absolute, since Next parses a proxy response's
 * Location without a base (a relative one fails with "Invalid URL").
 */
function redirectTo(request: NextRequest, path: string) {
  const url = new URL(path, APP_URL);
  const returnTo = request.nextUrl.searchParams.get(REDIRECT_PARAM);
  if (returnTo) {
    url.searchParams.set(REDIRECT_PARAM, returnTo);
  }
  return NextResponse.redirect(url, 307);
}

/**
 * Quick redirect based on whether a session cookie exists. The session is
 * still validated by apps/auth/api when a protected page renders.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (ROUTE_HANDLERS.includes(pathname)) {
    return NextResponse.next();
  }
  // Better Auth's API, proxied to apps/auth/api (next.config.ts).
  if (pathname.startsWith("/api/auth/")) {
    return NextResponse.next();
  }
  // The browser's telemetry (Grafana Faro), proxied to FARO_URL (next.config.ts).
  if (pathname === "/telemetry") {
    return NextResponse.next();
  }

  const hasSession = SESSION_COOKIES.some((name) => request.cookies.has(name));
  const isPublic = PUBLIC_PATHS.includes(pathname);

  if (!hasSession && !isPublic) {
    return redirectTo(request, "/sign-in");
  }
  // Already signed in (or just, by a verification link): back to the app
  // that asked, through /continue, which checks its URL.
  if (hasSession && isPublic) {
    return redirectTo(request, "/continue");
  }
  return intl(request);
}

export const config = {
  // Skip Next internals and static files.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
