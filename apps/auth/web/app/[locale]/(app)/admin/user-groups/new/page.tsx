import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import {
  PageContent,
  PageContentBody,
  PageContentDescription,
  PageContentHeader,
  PageContentTitle,
} from "@dafne/frontend-ui/components/page-content";
import { UserGroupForm } from "@dafne/frontend-user-groups/components/user-group-form";
import { userGroupApps, userGroupsTable } from "@/lib/user-groups";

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
        <UserGroupForm path={userGroupsTable.path} apps={userGroupApps()} />
      </PageContentBody>
    </PageContent>
  );
}
