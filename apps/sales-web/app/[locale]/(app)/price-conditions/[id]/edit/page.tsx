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
import { PriceConditionForm } from "@dafne/frontend-pricing/price-conditions/components/price-condition-form";
import { priceConditionsTable } from "@/lib/price-conditions-table";
import { loadPriceCondition } from "../load-price-condition";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: t("priceConditions.editMeta") };
}

export default function EditPriceConditionPage({
  params,
}: PageProps<"/[locale]/price-conditions/[id]/edit">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <EditPriceCondition params={params} />
    </Suspense>
  );
}

async function EditPriceCondition({
  params,
}: Pick<PageProps<"/[locale]/price-conditions/[id]/edit">, "params">) {
  const [priceCondition, units] = await Promise.all([loadPriceCondition((await params).id), listUomOptions()]);
  const t = await getTranslations();

  return (
    <PageContent>
      <BreadcrumbLabel
        href={`${priceConditionsTable.path}/${encodeURIComponent(priceCondition.id)}`}
        label={priceCondition.name}
      />
      <PageContentHeader>
        <PageContentTitle>
          {t("common.editTitle", {
            name: priceCondition.name,
          })}
        </PageContentTitle>
        <PageContentDescription>
          {t("priceConditions.editDescription")}
        </PageContentDescription>
      </PageContentHeader>
      <PageContentBody>
        <PriceConditionForm
          priceCondition={priceCondition}
          units={units}
          path={priceConditionsTable.path}
        />
      </PageContentBody>
    </PageContent>
  );
}
