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
import { PaymentTermForm } from "../payment-term-form";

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
        <PaymentTermForm />
      </PageContentBody>
    </PageContent>
  );
}
