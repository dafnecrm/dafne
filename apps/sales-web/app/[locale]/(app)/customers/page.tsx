import { PlusIcon, RefreshCcw } from "lucide-react";
import type { Metadata } from "next";
import { Can } from "@dafne/frontend-permissions";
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
import { listCustomers } from "@dafne/frontend-customers/server";
import { customersHiddenFields } from "@/lib/hidden-fields";
import { HiddenFields } from "@dafne/frontend-ui/components/hidden-fields";
import { customersTable } from "@/lib/customers-table";
import { getTableParams } from "@dafne/frontend-data-table";
import { requireUser } from "@/lib/session";
import { CustomersTable } from "@dafne/frontend-customers/components/customers-table";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("customers");
  return { title: t("title") };
}

export default function CustomersPage({
  searchParams,
}: PageProps<"/[locale]/customers">) {
  const t = useTranslations();
  return (
    <PageContent>
      <PageContentHeader>
        <PageContentTitle>{t("customers.title")}</PageContentTitle>
        <PageContentDescription>{t("common.listHint")}</PageContentDescription>
        <PageContentAction>
          {/* Only for who may create one; the API checks it too. */}
          <Can I="create" a="Customer">
            <Button
              variant="outline"
              size="sm"
              nativeButton={false}
              render={<Link href={`${customersTable.path}/new`} />}
            >
              <PlusIcon data-icon="inline-start" />
              {t("customers.new")}
            </Button>
          </Can>
          <Button
            variant="outline"
            size="icon-sm"
            nativeButton={false}
            render={<Link href={`${customersTable.path}`} />}
          >
            <RefreshCcw />
          </Button>
        </PageContentAction>
      </PageContentHeader>
      <PageContentBody>
        {/* The fields this app hides (lib/hidden-fields.ts). */}
        <HiddenFields fields={customersHiddenFields}>
          {/* The session and the query are read per request. */}
          <Suspense fallback={<Skeleton className="h-72 w-full" />}>
            <CustomersList searchParams={searchParams} />
          </Suspense>
        </HiddenFields>
      </PageContentBody>
    </PageContent>
  );
}

/** Fetches one page; the client table renders it. */
async function CustomersList({
  searchParams,
}: Pick<PageProps<"/[locale]/customers">, "searchParams">) {
  await requireUser();
  const params = getTableParams(await searchParams, customersTable);
  const data = await listCustomers({
    limit: params.pageSize,
    offset: params.offset,
    filters: params.filters,
    sort: params.sort,
  });

  return (
    <CustomersTable
      config={customersTable}
      customers={data.items}
      total={data.total}
      params={params}
    />
  );
}
