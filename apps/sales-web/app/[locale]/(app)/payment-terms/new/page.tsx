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
import { PaymentTermForm } from "@dafne/frontend-payment-terms/components/payment-term-form";
import { paymentTermsTable } from "@/lib/payment-terms-table";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: t("paymentTerms.new") };
}

export default function NewPaymentTermPage() {
  const t = useTranslations();
  return (
    <PageContent>
      <PageContentHeader>
        <PageContentTitle>{t("paymentTerms.new")}</PageContentTitle>
        <PageContentDescription>
          {t("paymentTerms.newDescription")}
        </PageContentDescription>
      </PageContentHeader>
      <PageContentBody>
        <PaymentTermForm path={paymentTermsTable.path} />
      </PageContentBody>
    </PageContent>
  );
}
