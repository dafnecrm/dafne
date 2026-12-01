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
import { PaymentTermDetails } from "@dafne/frontend-payment-terms/components/payment-term-detail";
import { PaymentTermDetailActions } from "@dafne/frontend-payment-terms/components/payment-term-detail-actions";
import { paymentTermsTable } from "@/lib/payment-terms-table";
import { loadPaymentTerm } from "./load-payment-term";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: t("paymentTerms.singular") };
}

export default function PaymentTermPage({
  params,
}: PageProps<"/[locale]/payment-terms/[id]">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <PaymentTermProfile params={params} />
    </Suspense>
  );
}

/** Loads the payment term: its id and actions, then its details. */
async function PaymentTermProfile({
  params,
}: Pick<PageProps<"/[locale]/payment-terms/[id]">, "params">) {
  const paymentTerm = await loadPaymentTerm((await params).id);
  const t = await getTranslations();

  return (
    <PageContent>
      <BreadcrumbLabel
        href={`${paymentTermsTable.path}/${encodeURIComponent(paymentTerm.id)}`}
        label={`${t("paymentTerms.singular")} ${paymentTerm.id}`}
      />
      <PageContentHeader>
        <PageContentTitle
          back={
            <PageContentBack
              label={t("paymentTerms.all")}
              render={<Link href={paymentTermsTable.path} />}
            />
          }
        >
          {`${t("paymentTerms.singular")} ${paymentTerm.id}`}
        </PageContentTitle>
        <PageContentAction className="flex flex-wrap justify-end gap-2">
          <PaymentTermDetailActions
            paymentTerm={paymentTerm}
            path={paymentTermsTable.path}
          />
        </PageContentAction>
      </PageContentHeader>
      <PageContentBody>
        <PaymentTermDetails paymentTerm={paymentTerm} />
      </PageContentBody>
    </PageContent>
  );
}
