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
import { SalesPriceConditionsTable } from "@dafne/frontend-sales-pricing/sales-price-conditions/components/sales-price-conditions-table";
import { listSalesPriceConditions } from "@dafne/frontend-sales-pricing/sales-price-conditions/server";
import { salesPriceConditionsTable } from "@/lib/sales-price-conditions-table";
import { requireUser } from "@/lib/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: t("salesPriceConditions.title") };
}

export default function SalesPriceConditionsPage({
  searchParams,
}: PageProps<"/[locale]/sales-price-conditions">) {
  const t = useTranslations();
  return (
    <PageContent>
      <PageContentHeader>
        <PageContentTitle>{t("salesPriceConditions.title")}</PageContentTitle>
        <PageContentDescription>{t("common.listHint")}</PageContentDescription>
        <PageContentAction>
          <Can I="create" a="SalesPriceCondition">
            <Button
              variant="outline"
              size="sm"
              nativeButton={false}
              render={<Link href={`${salesPriceConditionsTable.path}/new`} />}
            >
              <PlusIcon data-icon="inline-start" />
              {t("salesPriceConditions.new")}
            </Button>
          </Can>
          <Button
            variant="outline"
            size="icon-sm"
            nativeButton={false}
            render={<Link href={`${salesPriceConditionsTable.path}`} />}
          >
            <RefreshCcw />
          </Button>
        </PageContentAction>
      </PageContentHeader>
      <PageContentBody>
        {/* The session and the query are read per request. */}
        <Suspense fallback={<Skeleton className="h-72 w-full" />}>
          <SalesPriceConditionsList searchParams={searchParams} />
        </Suspense>
      </PageContentBody>
    </PageContent>
  );
}

/** Fetches one page; the client table renders it. */
async function SalesPriceConditionsList({
  searchParams,
}: Pick<PageProps<"/[locale]/sales-price-conditions">, "searchParams">) {
  await requireUser();
  const params = getTableParams(await searchParams, salesPriceConditionsTable);
  const data = await listSalesPriceConditions({
    limit: params.pageSize,
    offset: params.offset,
    filters: params.filters,
    sort: params.sort,
  });

  return (
    <SalesPriceConditionsTable
      config={salesPriceConditionsTable}
      salesPriceConditions={data.items}
      total={data.total}
      params={params}
    />
  );
}
