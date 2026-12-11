import { PlusIcon, RefreshCcw } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import {
  PageContent,
  PageContentAction,
  PageContentBody,
  PageContentDescription,
  PageContentHeader,
  PageContentTitle,
} from "@dafne/frontend-ui/components/page-content";
import { Button } from "@dafne/frontend-ui/components/button";
import { Can } from "@dafne/frontend-permissions";
import { Skeleton } from "@dafne/frontend-ui/components/skeleton";
import { getTableParams } from "@dafne/frontend-data-table";
import { PriceConditionsTable } from "@dafne/frontend-pricing/price-conditions/components/price-conditions-table";
import { listPriceConditions } from "@dafne/frontend-pricing/price-conditions/server";
import { priceConditionsTable } from "@/lib/price-conditions-table";
import { requireUser } from "@/lib/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: t("priceConditions.title") };
}

export default function PriceConditionsPage({
  searchParams,
}: PageProps<"/[locale]/price-conditions">) {
  const t = useTranslations();
  return (
    <PageContent>
      <PageContentHeader>
        <PageContentTitle>{t("priceConditions.title")}</PageContentTitle>
        <PageContentDescription>{t("common.listHint")}</PageContentDescription>
        <PageContentAction>
          <Can I="create" a="PriceCondition">
            <Button
              variant="outline"
              size="sm"
              nativeButton={false}
              render={<Link href={`${priceConditionsTable.path}/new`} />}
            >
              <PlusIcon data-icon="inline-start" />
              {t("priceConditions.new")}
            </Button>
          </Can>
          <Button
            variant="outline"
            size="icon-sm"
            nativeButton={false}
            render={<Link href={`${priceConditionsTable.path}`} />}
          >
            <RefreshCcw />
          </Button>
        </PageContentAction>
      </PageContentHeader>
      <PageContentBody>
        {/* The session and the query are read per request. */}
        <Suspense fallback={<Skeleton className="h-72 w-full" />}>
          <PriceConditionsList searchParams={searchParams} />
        </Suspense>
      </PageContentBody>
    </PageContent>
  );
}

/** Fetches one page; the client table renders it. */
async function PriceConditionsList({
  searchParams,
}: Pick<PageProps<"/[locale]/price-conditions">, "searchParams">) {
  await requireUser();
  const params = getTableParams(await searchParams, priceConditionsTable);
  const data = await listPriceConditions({
    limit: params.pageSize,
    offset: params.offset,
    filters: params.filters,
    sort: params.sort,
  });

  return (
    <PriceConditionsTable
      config={priceConditionsTable}
      priceConditions={data.items}
      total={data.total}
      params={params}
    />
  );
}
