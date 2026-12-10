import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@dafne/frontend-ui/components/skeleton";
import { listUomOptions } from "@dafne/frontend-products/uoms/server";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import {
  PageContent,
  PageContentBody,
  PageContentDescription,
  PageContentHeader,
  PageContentTitle,
} from "@dafne/frontend-ui/components/page-content";
import { SalesPriceConditionForm } from "@dafne/frontend-sales-pricing/sales-price-conditions/components/sales-price-condition-form";
import { salesPriceConditionsTable } from "@/lib/sales-price-conditions-table";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: t("salesPriceConditions.new") };
}

export default function NewSalesPriceConditionPage() {
  const t = useTranslations();
  return (
    <PageContent>
      <PageContentHeader>
        <PageContentTitle>{t("salesPriceConditions.new")}</PageContentTitle>
        <PageContentDescription>
          {t("salesPriceConditions.newDescription")}
        </PageContentDescription>
      </PageContentHeader>
      <PageContentBody>
        {/* The units are read per request. */}
        <Suspense fallback={<Skeleton className="h-96 w-full" />}>
          <NewSalesPriceCondition />
        </Suspense>
      </PageContentBody>
    </PageContent>
  );
}

async function NewSalesPriceCondition() {
  return <SalesPriceConditionForm units={await listUomOptions()} path={salesPriceConditionsTable.path} />;
}
