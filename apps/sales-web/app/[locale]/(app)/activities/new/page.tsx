import { getTranslations } from "next-intl/server";
import type { Metadata } from "next";
import {
  PageContent,
  PageContentBody,
  PageContentDescription,
  PageContentHeader,
  PageContentTitle,
} from "@dafne/frontend-ui/components/page-content";
import { ActivityForm } from "@dafne/frontend-activities/components/activity-form";
import { requireUser } from "@/lib/session";
import { Suspense } from "react";
import { Skeleton } from "@dafne/frontend-ui/components/skeleton";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("activities");
  return { title: t("new") };
}

export default async function NewActivityPage() {
  return <Suspense fallback={<Skeleton className="h-96 w-full" />}>
    <NewActivity />
  </Suspense>
}

async function NewActivity() {
  const [t, user] = await Promise.all([
    getTranslations("activities"),
    requireUser(),
  ]);

  return (
    <PageContent>
      <PageContentHeader>
        <PageContentTitle>{t("new")}</PageContentTitle>
        <PageContentDescription>{t("newDescription")}</PageContentDescription>
      </PageContentHeader>
      <PageContentBody>
        <ActivityForm user={user} />
      </PageContentBody>
    </PageContent>
  );
}
