import type { Metadata } from "next";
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
import { InvoiceForm } from "@dafne/frontend-invoices/components/invoice-form";
import { invoicesTable } from "@/lib/invoices-table";
import { loadInvoice } from "../load-invoice";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: t("invoices.editMeta") };
}

export default function EditInvoicePage({
  params,
}: PageProps<"/[locale]/invoices/[id]/edit">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <EditInvoice params={params} />
    </Suspense>
  );
}

async function EditInvoice({
  params,
}: Pick<PageProps<"/[locale]/invoices/[id]/edit">, "params">) {
  const invoice = await loadInvoice((await params).id);
  const t = await getTranslations();

  return (
    <PageContent>
      <BreadcrumbLabel
        href={`${invoicesTable.path}/${encodeURIComponent(invoice.id)}`}
        label={`${t("invoices.singular")} ${invoice.id}`}
      />
      <PageContentHeader>
        <PageContentTitle>
          {t("common.editTitle", {
            name: `${t("invoices.singular")} ${invoice.id}`,
          })}
        </PageContentTitle>
        <PageContentDescription>
          {t("invoices.editDescription")}
        </PageContentDescription>
      </PageContentHeader>
      <PageContentBody>
        <InvoiceForm invoice={invoice} path={invoicesTable.path} />
      </PageContentBody>
    </PageContent>
  );
}
