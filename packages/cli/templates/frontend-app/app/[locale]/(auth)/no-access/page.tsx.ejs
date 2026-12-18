import { getTranslations } from "next-intl/server";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { canUseApp, signInUrl } from "@dafne/frontend-auth";
import { APP_NAME, APP_URL, AUTH_WEB_URL } from "@dafne/frontend-api/server";
import { Skeleton } from "@dafne/frontend-ui/components/skeleton";
import { getCurrentUser } from "@/lib/session";
import { NoAccess } from "./no-access";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth.noAccess");
  return { title: t("meta") };
}

/**
 * Where requireUser() sends a signed-in user who can't use this app (no
 * APP_NAME row in their app_access, not a global admin). The session is
 * shared by every app: they can sign out, or go on using theirs.
 */
export default function NoAccessPage() {
  return (
    <Suspense fallback={<Skeleton className="h-48 w-full rounded-xl" />}>
      <NoAccessForUser />
    </Suspense>
  );
}

async function NoAccessForUser() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/session-expired");
  }
  if (canUseApp(user, APP_NAME)) {
    redirect("/");
  }
  return <NoAccess email={user.email} signInUrl={signInUrl(AUTH_WEB_URL, APP_URL)} />;
}
