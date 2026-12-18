import { ArrowUpRightIcon, LayoutGridIcon } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { userApps } from "@dafne/frontend-auth";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@dafne/frontend-ui/components/empty";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@dafne/frontend-ui/components/item";
import {
  PageContent,
  PageContentBody,
  PageContentDescription,
  PageContentHeader,
  PageContentTitle,
} from "@dafne/frontend-ui/components/page-content";
import { Skeleton } from "@dafne/frontend-ui/components/skeleton";
import { appUrls } from "@/lib/redirect";
import { isAdmin, requireUser } from "@/lib/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("apps");
  return { title: t("title") };
}

/**
 * Home, signed in: the apps the user can use (app_access, every app for a
 * global admin), where /continue goes without a return URL.
 */
export default function AppsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-48 w-full rounded-xl" />}>
      <Apps />
    </Suspense>
  );
}

async function Apps() {
  const user = await requireUser();
  const t = await getTranslations("apps");
  const urls = appUrls();
  const roles = userApps(user);
  const names = isAdmin(user) ? Object.keys(urls) : Object.keys(roles).filter((name) => urls[name]);

  return (
    <PageContent>
      <PageContentHeader>
        <PageContentTitle>{t("welcome", { name: user.firstname })}</PageContentTitle>
        <PageContentDescription>{t("description")}</PageContentDescription>
      </PageContentHeader>
      <PageContentBody>
        {names.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <LayoutGridIcon />
              </EmptyMedia>
              <EmptyTitle>{t("none")}</EmptyTitle>
              <EmptyDescription>{t("noneDescription")}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <ItemGroup className="gap-2">
            {names.map((name) => (
              <Item key={name} variant="outline" render={<a href={urls[name]} />}>
                <ItemMedia variant="icon">
                  <LayoutGridIcon />
                </ItemMedia>
                <ItemContent>
                  <ItemTitle className="capitalize">{name}</ItemTitle>
                  <ItemDescription>{new URL(urls[name]).host}</ItemDescription>
                </ItemContent>
                <ItemActions>
                  <ArrowUpRightIcon className="size-4 text-muted-foreground" />
                </ItemActions>
              </Item>
            ))}
          </ItemGroup>
        )}
      </PageContentBody>
    </PageContent>
  );
}
