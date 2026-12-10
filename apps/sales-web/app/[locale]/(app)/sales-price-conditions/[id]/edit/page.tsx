import type { Metadata } from "next";
import { listUomOptions } from "@dafne/frontend-products/uoms/server";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { BreadcrumbLabel } from "@/components/page-breadcrumb";
import {
  PageContent,
  PageContentBody,
  PageContentDescription,
  PageContentHeader,
  PageContentTitle,
} from "@dafne/frontend-ui/components/page-content";
import { Skeleton } from "@dafne/frontend-ui/components/skeleton";
import { SalesPriceConditionForm } from "@dafne/frontend-sales-pricing/sales-price-conditions/components/sales-price-condition-form";
import { salesPriceConditionsTable } from "@/lib/sales-price-conditions-table";
import { loadSalesPriceCondition } from "../load-sales-price-condition";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: t("salesPriceConditions.editMeta") };
}

export default function EditSalesPriceConditionPage({
  params,
}: PageProps<"/[locale]/sales-price-conditions/[id]/edit">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <EditSalesPriceCondition params={params} />
    </Suspense>
  );
}

async function EditSalesPriceCondition({
  params,
}: Pick<PageProps<"/[locale]/sales-price-conditions/[id]/edit">, "params">) {
  const [salesPriceCondition, units] = await Promise.all([loadSalesPriceCondition((await params).id), listUomOptions()]);
  const t = await getTranslations();

  return (
    <PageContent>
      <BreadcrumbLabel
        href={`${salesPriceConditionsTable.path}/${encodeURIComponent(salesPriceCondition.id)}`}
        label={salesPriceCondition.name}
      />
      <PageContentHeader>
        <PageContentTitle>
          {t("common.editTitle", {
            name: salesPriceCondition.name,
          })}
        </PageContentTitle>
        <PageContentDescription>
          {t("salesPriceConditions.editDescription")}
        </PageContentDescription>
      </PageContentHeader>
      <PageContentBody>
        <SalesPriceConditionForm
          salesPriceCondition={salesPriceCondition}
          units={units}
          path={salesPriceConditionsTable.path}
        />
      </PageContentBody>
    </PageContent>
  );
}
