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
import { PaymentTermDetailActions } from "../payment-term-detail-actions";
import { PaymentTermDetails } from "../payment-term-detail";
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
        href={`/payment-terms/${encodeURIComponent(paymentTerm.id)}`}
        label={`${t("paymentTerms.singular")} ${paymentTerm.id}`}
      />
      <PageContentHeader>
        <PageContentTitle
          back={
            <PageContentBack
              label={t("paymentTerms.all")}
              render={<Link href="/payment-terms" />}
            />
          }
        >
          {`${t("paymentTerms.singular")} ${paymentTerm.id}`}
        </PageContentTitle>
        <PageContentAction className="flex flex-wrap justify-end gap-2">
          <PaymentTermDetailActions paymentTerm={paymentTerm} />
        </PageContentAction>
      </PageContentHeader>
      <PageContentBody>
        <PaymentTermDetails paymentTerm={paymentTerm} />
      </PageContentBody>
    </PageContent>
  );
}
