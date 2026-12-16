import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { Skeleton } from "@dafne/frontend-ui/components/skeleton";
import {
  PageContent,
  PageContentBody,
  PageContentDescription,
  PageContentHeader,
  PageContentTitle,
} from "@dafne/frontend-ui/components/page-content";
import { CustomerForm } from "@dafne/frontend-customers/components/customer-form";
import { HiddenFields } from "@dafne/frontend-ui/components/hidden-fields";
import { customersHiddenFields } from "@/lib/hidden-fields";
import { customersTable } from "@/lib/customers-table";
import { listPaymentTermOptions } from "@dafne/frontend-payment-terms/server";
import { requireUser } from "@/lib/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("customers");
  return { title: t("new") };
}

export default function NewCustomerPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <NewCustomer />
    </Suspense>
  );
}

/** Loads the payment terms the form offers. */
async function NewCustomer() {
  const [t, paymentTerms, user] = await Promise.all([
    getTranslations("customers"),
    listPaymentTermOptions(),
    requireUser(),
  ]);
  return (
    <PageContent>
      <PageContentHeader>
        <PageContentTitle>{t("new")}</PageContentTitle>
        <PageContentDescription>{t("newDescription")}</PageContentDescription>
      </PageContentHeader>
      <PageContentBody>
        {/* The fields this app hides (lib/hidden-fields.ts). */}
        <HiddenFields fields={customersHiddenFields}>
          <CustomerForm
            path={customersTable.path}
            paymentTerms={paymentTerms}
            user={{ id: user.id, role: user.role }}
          />
        </HiddenFields>
      </PageContentBody>
    </PageContent>
  );
}
