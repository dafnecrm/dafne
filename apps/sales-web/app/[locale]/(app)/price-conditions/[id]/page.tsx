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
import { PriceConditionDetails } from "@dafne/frontend-pricing/price-conditions/components/price-condition-detail";
import { PriceConditionDetailActions } from "@dafne/frontend-pricing/price-conditions/components/price-condition-detail-actions";
import { priceConditionsTable } from "@/lib/price-conditions-table";
import { loadPriceCondition } from "./load-price-condition";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: t("priceConditions.singular") };
}

export default function PriceConditionPage({
  params,
}: PageProps<"/[locale]/price-conditions/[id]">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <PriceConditionProfile params={params} />
    </Suspense>
  );
}

/** Loads the price condition: its id and actions, then its details. */
async function PriceConditionProfile({
  params,
}: Pick<PageProps<"/[locale]/price-conditions/[id]">, "params">) {
  const priceCondition = await loadPriceCondition((await params).id);
  const t = await getTranslations();

  return (
    <PageContent>
      <BreadcrumbLabel
        href={`${priceConditionsTable.path}/${encodeURIComponent(priceCondition.id)}`}
        label={priceCondition.name}
      />
      <PageContentHeader>
        <PageContentTitle
          back={
            <PageContentBack
              label={t("priceConditions.all")}
              render={<Link href={priceConditionsTable.path} />}
            />
          }
        >
          {priceCondition.name}
        </PageContentTitle>
        <PageContentAction className="flex flex-wrap justify-end gap-2">
          <PriceConditionDetailActions
            priceCondition={priceCondition}
            path={priceConditionsTable.path}
          />
        </PageContentAction>
      </PageContentHeader>
      <PageContentBody>
        <PriceConditionDetails priceCondition={priceCondition} />
      </PageContentBody>
    </PageContent>
  );
}
