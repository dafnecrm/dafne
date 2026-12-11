import { PlusIcon, RefreshCcw } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { Can } from "@dafne/frontend-permissions";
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
import { EmailTemplatesTable } from "@dafne/frontend-notifications/email-templates/components/email-templates-table";
import { listEmailTemplates } from "@dafne/frontend-notifications/email-templates/server";
import { emailTemplatesTable } from "@/lib/email-templates-table";
import { requireUser } from "@/lib/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: t("emailTemplates.title") };
}

export default function EmailTemplatesPage({
  searchParams,
}: PageProps<"/[locale]/email-templates">) {
  const t = useTranslations();
  return (
    <PageContent>
      <PageContentHeader>
        <PageContentTitle>{t("emailTemplates.title")}</PageContentTitle>
        <PageContentDescription>{t("common.listHint")}</PageContentDescription>
        <PageContentAction>
          <Can I="create" a="EmailTemplate">
            <Button
              variant="outline"
              size="sm"
              nativeButton={false}
              render={<Link href={`${emailTemplatesTable.path}/new`} />}
            >
              <PlusIcon data-icon="inline-start" />
              {t("emailTemplates.new")}
            </Button>
          </Can>
          <Button
            variant="outline"
            size="icon-sm"
            nativeButton={false}
            render={<Link href={`${emailTemplatesTable.path}`} />}
          >
            <RefreshCcw />
          </Button>
        </PageContentAction>
      </PageContentHeader>
      <PageContentBody>
        {/* The session and the query are read per request. */}
        <Suspense fallback={<Skeleton className="h-72 w-full" />}>
          <EmailTemplatesList searchParams={searchParams} />
        </Suspense>
      </PageContentBody>
    </PageContent>
  );
}

/** Fetches one page; the client table renders it. */
async function EmailTemplatesList({
  searchParams,
}: Pick<PageProps<"/[locale]/email-templates">, "searchParams">) {
  await requireUser();
  const params = getTableParams(await searchParams, emailTemplatesTable);
  const data = await listEmailTemplates({
    limit: params.pageSize,
    offset: params.offset,
    filters: params.filters,
    sort: params.sort,
  });

  return (
    <EmailTemplatesTable
      config={emailTemplatesTable}
      emailTemplates={data.items}
      total={data.total}
      params={params}
    />
  );
}
