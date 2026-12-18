import { ArrowUpRightIcon, LayoutGridIcon } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { userAppLinks } from "@dafne/frontend-auth";
import { APP_URLS } from "@dafne/frontend-api/server";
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
import { requireUser } from "@/lib/session";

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
  const apps = userAppLinks(user, APP_URLS);

  return (
    <PageContent>
      <PageContentHeader>
        <PageContentTitle>{t("welcome", { name: user.firstname })}</PageContentTitle>
        <PageContentDescription>{t("description")}</PageContentDescription>
      </PageContentHeader>
      <PageContentBody>
        {apps.length === 0 ? (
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
            {apps.map(({ name, url }) => (
              <Item key={name} variant="outline" render={<a href={url} />}>
                <ItemMedia variant="icon">
                  <LayoutGridIcon />
                </ItemMedia>
                <ItemContent>
                  <ItemTitle className="capitalize">{name}</ItemTitle>
                  <ItemDescription>{new URL(url).host}</ItemDescription>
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
