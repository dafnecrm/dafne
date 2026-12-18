import { NextResponse, type NextRequest } from "next/server";
import createMiddleware from "next-intl/middleware";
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
 * A redirect within this app, keeping the return URL (`?redirect=`). The
 * Location is relative: behind the dev proxy, request.url holds the address
 * Next listens on, not the one the browser used.
 */
function redirectTo(request: NextRequest, path: string) {
  const returnTo = request.nextUrl.searchParams.get(REDIRECT_PARAM);
  const location = returnTo ? `${path}?${new URLSearchParams({ [REDIRECT_PARAM]: returnTo })}` : path;
  return new NextResponse(null, { status: 307, headers: { location } });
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
