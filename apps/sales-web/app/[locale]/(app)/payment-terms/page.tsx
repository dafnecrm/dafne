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
import { Skeleton } from "@dafne/frontend-ui/components/skeleton";
import { getTableParams } from "@dafne/frontend-data-table";
import { PaymentTermsTable } from "@dafne/frontend-payment-terms/components/payment-terms-table";
import { listPaymentTerms } from "@dafne/frontend-payment-terms/server";
import { paymentTermsTable } from "@/lib/payment-terms-table";
import { requireUser } from "@/lib/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: t("paymentTerms.title") };
}

export default function PaymentTermsPage({
  searchParams,
}: PageProps<"/[locale]/payment-terms">) {
  const t = useTranslations();
  return (
    <PageContent>
      <PageContentHeader>
        <PageContentTitle>{t("paymentTerms.title")}</PageContentTitle>
        <PageContentDescription>{t("common.listHint")}</PageContentDescription>
        <PageContentAction>
          <Button
            variant="outline"
            size="sm"
            nativeButton={false}
            render={<Link href={`${paymentTermsTable.path}/new`} />}
          >
            <PlusIcon data-icon="inline-start" />
            {t("paymentTerms.new")}
          </Button>
          <Button
            variant="outline"
            size="icon-sm"
            nativeButton={false}
            render={<Link href={`${paymentTermsTable.path}`} />}
          >
            <RefreshCcw />
          </Button>
        </PageContentAction>
      </PageContentHeader>
      <PageContentBody>
        {/* The session and the query are read per request. */}
        <Suspense fallback={<Skeleton className="h-72 w-full" />}>
          <PaymentTermsList searchParams={searchParams} />
        </Suspense>
      </PageContentBody>
    </PageContent>
  );
}

/** Fetches one page; the client table renders it. */
async function PaymentTermsList({
  searchParams,
}: Pick<PageProps<"/[locale]/payment-terms">, "searchParams">) {
  await requireUser();
  const params = getTableParams(await searchParams, paymentTermsTable);
  const data = await listPaymentTerms({
    limit: params.pageSize,
    offset: params.offset,
    filters: params.filters,
    sort: params.sort,
  });

  return (
    <PaymentTermsTable
      config={paymentTermsTable}
      paymentTerms={data.items}
      total={data.total}
      params={params}
    />
  );
}
