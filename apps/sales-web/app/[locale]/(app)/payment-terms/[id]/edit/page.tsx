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
import { PaymentTermForm } from "@dafne/frontend-payment-terms/components/payment-term-form";
import { paymentTermsTable } from "@/lib/payment-terms-table";
import { loadPaymentTerm } from "../load-payment-term";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: t("paymentTerms.editMeta") };
}

export default function EditPaymentTermPage({
  params,
}: PageProps<"/[locale]/payment-terms/[id]/edit">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <EditPaymentTerm params={params} />
    </Suspense>
  );
}

async function EditPaymentTerm({
  params,
}: Pick<PageProps<"/[locale]/payment-terms/[id]/edit">, "params">) {
  const paymentTerm = await loadPaymentTerm((await params).id);
  const t = await getTranslations();

  return (
    <PageContent>
      <BreadcrumbLabel
        href={`${paymentTermsTable.path}/${encodeURIComponent(paymentTerm.id)}`}
        label={`${t("paymentTerms.singular")} ${paymentTerm.id}`}
      />
      <PageContentHeader>
        <PageContentTitle>
          {t("common.editTitle", {
            name: `${t("paymentTerms.singular")} ${paymentTerm.id}`,
          })}
        </PageContentTitle>
        <PageContentDescription>
          {t("paymentTerms.editDescription")}
        </PageContentDescription>
      </PageContentHeader>
      <PageContentBody>
        <PaymentTermForm
          paymentTerm={paymentTerm}
          path={paymentTermsTable.path}
        />
      </PageContentBody>
    </PageContent>
  );
}
