import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import {
  PageContent,
  PageContentBody,
  PageContentDescription,
  PageContentHeader,
  PageContentTitle,
} from "@dafne/frontend-ui/components/page-content";
import { Skeleton } from "@dafne/frontend-ui/components/skeleton";
import { NotAllowed } from "@dafne/frontend-users/components/not-allowed";
import { SecuritySettingsForm } from "@dafne/frontend-users/components/security-settings-form";
import { getSecuritySettings } from "@dafne/frontend-users/server";
import { isAdmin, requireUser } from "@/lib/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("users.securitySettings");
  return { title: t("title") };
}

/** The sign-in's security settings (docs/auth-two-factor.md), for admins. */
export default function SecuritySettingsPage() {
  const t = useTranslations("users.securitySettings");
  return (
    <PageContent>
      <PageContentHeader>
        <PageContentTitle>{t("title")}</PageContentTitle>
        <PageContentDescription>{t("description")}</PageContentDescription>
      </PageContentHeader>
      <PageContentBody>
        <Suspense fallback={<Skeleton className="h-40 w-full max-w-md" />}>
          <Settings />
        </Suspense>
      </PageContentBody>
    </PageContent>
  );
}

async function Settings() {
  const t = await getTranslations("users.securitySettings");
  // apps/auth/api checks it again.
  if (!isAdmin(await requireUser())) {
    return <NotAllowed>{t("notAllowed")}</NotAllowed>;
  }
  return <SecuritySettingsForm settings={await getSecuritySettings()} />;
}
