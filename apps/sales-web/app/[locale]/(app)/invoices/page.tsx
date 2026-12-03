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
import { InvoicesTable } from "@dafne/frontend-invoices/components/invoices-table";
import { listInvoices } from "@dafne/frontend-invoices/server";
import { invoicesTable } from "@/lib/invoices-table";
import { requireUser } from "@/lib/session";
import { Can } from "@dafne/frontend-permissions";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: t("invoices.title") };
}

export default function InvoicesPage({
  searchParams,
}: PageProps<"/[locale]/invoices">) {
  const t = useTranslations();
  return (
    <PageContent>
      <PageContentHeader>
        <PageContentTitle>{t("invoices.title")}</PageContentTitle>
        <PageContentDescription>{t("common.listHint")}</PageContentDescription>
        <PageContentAction>
          <Can I="create" a="Invoice">
            <Button
              variant="outline"
              size="sm"
              nativeButton={false}
              render={<Link href={`${invoicesTable.path}/new`} />}
            >
              <PlusIcon data-icon="inline-start" />
              {t("invoices.new")}
            </Button>
          </Can>
          <Button
            variant="outline"
            size="icon-sm"
            nativeButton={false}
            render={<Link href={`${invoicesTable.path}`} />}
          >
            <RefreshCcw />
          </Button>
        </PageContentAction>
      </PageContentHeader>
      <PageContentBody>
        {/* The session and the query are read per request. */}
        <Suspense fallback={<Skeleton className="h-72 w-full" />}>
          <InvoicesList searchParams={searchParams} />
        </Suspense>
      </PageContentBody>
    </PageContent>
  );
}

/** Fetches one page; the client table renders it. */
async function InvoicesList({
  searchParams,
}: Pick<PageProps<"/[locale]/invoices">, "searchParams">) {
  await requireUser();
  const params = getTableParams(await searchParams, invoicesTable);
  const data = await listInvoices({
    limit: params.pageSize,
    offset: params.offset,
    filters: params.filters,
    sort: params.sort,
  });

  return (
    <InvoicesTable
      config={invoicesTable}
      invoices={data.items}
      total={data.total}
      params={params}
    />
  );
}
