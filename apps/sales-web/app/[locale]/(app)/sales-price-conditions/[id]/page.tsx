import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { BreadcrumbLabel } from "@/components/page-breadcrumb";
import {
  PageContent,
  PageContentAction,
  PageContentBody,
  PageContentHeader,
  PageContentBack,
  PageContentTitle,
} from "@dafne/frontend-ui/components/page-content";
import { Skeleton } from "@dafne/frontend-ui/components/skeleton";
import { SalesPriceConditionDetails } from "@dafne/frontend-sales-pricing/sales-price-conditions/components/sales-price-condition-detail";
import { SalesPriceConditionDetailActions } from "@dafne/frontend-sales-pricing/sales-price-conditions/components/sales-price-condition-detail-actions";
import { salesPriceConditionsTable } from "@/lib/sales-price-conditions-table";
import { loadSalesPriceCondition } from "./load-sales-price-condition";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: t("salesPriceConditions.singular") };
}

export default function SalesPriceConditionPage({
  params,
}: PageProps<"/[locale]/sales-price-conditions/[id]">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <SalesPriceConditionProfile params={params} />
    </Suspense>
  );
}

/** Loads the sales price condition: its id and actions, then its details. */
async function SalesPriceConditionProfile({
  params,
}: Pick<PageProps<"/[locale]/sales-price-conditions/[id]">, "params">) {
  const salesPriceCondition = await loadSalesPriceCondition((await params).id);
  const t = await getTranslations();

  return (
    <PageContent>
      <BreadcrumbLabel
        href={`${salesPriceConditionsTable.path}/${encodeURIComponent(salesPriceCondition.id)}`}
        label={salesPriceCondition.name}
      />
      <PageContentHeader>
        <PageContentTitle
          back={
            <PageContentBack
              label={t("salesPriceConditions.all")}
              render={<Link href={salesPriceConditionsTable.path} />}
            />
          }
        >
          {salesPriceCondition.name}
        </PageContentTitle>
        <PageContentAction className="flex flex-wrap justify-end gap-2">
          <SalesPriceConditionDetailActions
            salesPriceCondition={salesPriceCondition}
            path={salesPriceConditionsTable.path}
          />
        </PageContentAction>
      </PageContentHeader>
      <PageContentBody>
        <SalesPriceConditionDetails salesPriceCondition={salesPriceCondition} />
      </PageContentBody>
    </PageContent>
  );
}
