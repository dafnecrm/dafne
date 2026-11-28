import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import {
  PageContent,
  PageContentBody,
  PageContentDescription,
  PageContentHeader,
  PageContentTitle,
} from "@dafne/frontend-ui/components/page-content";
import { InvoiceForm } from "@dafne/frontend-invoices/components/invoice-form";
import { invoicesTable } from "@/lib/invoices-table";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: t("invoices.new") };
}

export default function NewInvoicePage() {
  const t = useTranslations();
  return (
    <PageContent>
      <PageContentHeader>
        <PageContentTitle>{t("invoices.new")}</PageContentTitle>
        <PageContentDescription>
          {t("invoices.newDescription")}
        </PageContentDescription>
      </PageContentHeader>
      <PageContentBody>
        <InvoiceForm path={invoicesTable.path} />
      </PageContentBody>
    </PageContent>
  );
}
