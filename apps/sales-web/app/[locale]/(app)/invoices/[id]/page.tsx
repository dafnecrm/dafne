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
import { InvoiceDetails } from "@dafne/frontend-invoices/components/invoice-detail";
import { InvoiceDetailActions } from "@dafne/frontend-invoices/components/invoice-detail-actions";
import { invoicesTable } from "@/lib/invoices-table";
import { customersTable } from "@/lib/customers-table";
import { salesOrdersTable } from "@/lib/sales-orders-table";
import { loadInvoice } from "./load-invoice";
import { listTemplatesFor } from "@dafne/frontend-documents/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: t("invoices.singular") };
}

export default function InvoicePage({
  params,
}: PageProps<"/[locale]/invoices/[id]">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <InvoiceProfile params={params} />
    </Suspense>
  );
}

/** Loads the invoice: its id and actions, then its details. */
async function InvoiceProfile({
  params,
}: Pick<PageProps<"/[locale]/invoices/[id]">, "params">) {
  const [invoice, pdfTemplates, t] = await Promise.all([
    loadInvoice((await params).id),
    listTemplatesFor("invoice"),
    getTranslations(),
  ])

  return (
    <PageContent>
      <BreadcrumbLabel
        href={`${invoicesTable.path}/${encodeURIComponent(invoice.id)}`}
        label={`${t("invoices.singular")} ${invoice.id}`}
      />
      <PageContentHeader>
        <PageContentTitle
          back={
            <PageContentBack
              label={t("invoices.all")}
              render={<Link href={invoicesTable.path} />}
            />
          }
        >
          {`${t("invoices.singular")} ${invoice.id}`}
        </PageContentTitle>
        <PageContentAction className="flex flex-wrap justify-end gap-2">
          <InvoiceDetailActions
            invoice={invoice}
            path={invoicesTable.path}
            pdfTemplates={pdfTemplates}
          />
        </PageContentAction>
      </PageContentHeader>
      <PageContentBody>
        <InvoiceDetails
          invoice={invoice}
          customersPath={customersTable.path}
          salesOrdersPath={salesOrdersTable.path}
        />
      </PageContentBody>
    </PageContent>
  );
}
