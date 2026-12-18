import { NextResponse, type NextRequest } from "next/server";
import { REDIRECT_PARAM } from "@dafne/frontend-auth";
import { safeRedirect } from "@/lib/redirect";

/**
 * The way out of auth-web, after sign-in or from the account: to the app
 * page of `?redirect=` when it is on one of the apps' hosts (REDIRECT_HOSTS),
 * else to this app's home (the list of the user's apps). The only place
 * that follows a return URL, so nothing else can turn it into an open
 * redirect. The Location of home is relative: behind the dev proxy,
 * request.url holds the address Next listens on.
 */
export function GET(request: NextRequest) {
  const target = safeRedirect(request.nextUrl.searchParams.get(REDIRECT_PARAM)) ?? "/";
  return new NextResponse(null, { status: 307, headers: { location: target } });
}
