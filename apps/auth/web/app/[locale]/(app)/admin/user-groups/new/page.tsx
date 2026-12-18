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
import { UserGroupForm } from "@dafne/frontend-user-groups/components/user-group-form";
import { userGroupCatalogs, userGroupsTable } from "@/lib/user-groups";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: t("userGroups.new") };
}

export default function NewUserGroupPage() {
  const t = useTranslations();
  return (
    <PageContent>
      <PageContentHeader>
        <PageContentTitle>{t("userGroups.new")}</PageContentTitle>
        <PageContentDescription>
          {t("userGroups.newDescription")}
        </PageContentDescription>
      </PageContentHeader>
      <PageContentBody>
        <Suspense fallback={<Skeleton className="h-96 w-full" />}>
          <NewUserGroupForm />
        </Suspense>
      </PageContentBody>
    </PageContent>
  );
}

/** The form, once each app's API says what a group can be given there. */
async function NewUserGroupForm() {
  return <UserGroupForm path={userGroupsTable.path} catalogs={await userGroupCatalogs()} />;
}
