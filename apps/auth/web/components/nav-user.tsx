"use client";

import type { AppLink } from "@dafne/frontend-auth";
import {
  NavUser as AuthNavUser,
  type NavUserUser,
} from "@dafne/frontend-auth/components/nav-user";
import { routing } from "@/i18n/routing";
import { useReturnTo } from "@/lib/return-to";

/**
 * The shared user menu (@dafne/frontend-auth), its links pages of this app
 * that keep the return URL, and the user's `apps`: needs <Suspense>.
 */
export function NavUser({
  user,
  apps,
  cookieDomain,
}: {
  user: NavUserUser;
  apps: readonly AppLink[];
  cookieDomain?: string;
}) {
  const { withReturnTo } = useReturnTo();
  return (
    <AuthNavUser
      user={user}
      links={{
        account: withReturnTo("/account"),
        password: withReturnTo("/account/password"),
        // Then still back to the app afterwards.
        signIn: withReturnTo("/sign-in"),
        // Its home: every app of the user.
        apps: "/",
      }}
      locales={routing.locales}
      apps={apps}
      cookieDomain={cookieDomain}
      internal
    />
  );
}
