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
import { PriceConditionForm } from "@dafne/frontend-pricing/price-conditions/components/price-condition-form";
import { priceConditionsTable } from "@/lib/price-conditions-table";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: t("priceConditions.new") };
}

export default function NewPriceConditionPage() {
  const t = useTranslations();
  return (
    <PageContent>
      <PageContentHeader>
        <PageContentTitle>{t("priceConditions.new")}</PageContentTitle>
        <PageContentDescription>
          {t("priceConditions.newDescription")}
        </PageContentDescription>
      </PageContentHeader>
      <PageContentBody>
        {/* The units are read per request. */}
        <Suspense fallback={<Skeleton className="h-96 w-full" />}>
          <NewPriceCondition />
        </Suspense>
      </PageContentBody>
    </PageContent>
  );
}

async function NewPriceCondition() {
  return <PriceConditionForm units={await listUomOptions()} path={priceConditionsTable.path} />;
}
