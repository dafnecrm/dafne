"use client";

import {
  NavUser as AuthNavUser,
  type NavUserUser,
} from "@dafne/frontend-auth/components/nav-user";
import { routing } from "@/i18n/routing";
import { useReturnTo } from "@/lib/return-to";

/**
 * The shared user menu (@dafne/frontend-auth), its links pages of this app
 * that keep the return URL: needs <Suspense>.
 */
export function NavUser({ user, cookieDomain }: { user: NavUserUser; cookieDomain?: string }) {
  const { withReturnTo } = useReturnTo();
  return (
    <AuthNavUser
      user={user}
      links={{
        account: withReturnTo("/account"),
        password: withReturnTo("/account/password"),
        // Then still back to the app afterwards.
        signIn: withReturnTo("/sign-in"),
      }}
      locales={routing.locales}
      cookieDomain={cookieDomain}
      internal
    />
  );
}
