import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import {
  PageContent,
  PageContentBody,
  PageContentDescription,
  PageContentHeader,
  PageContentTitle,
} from "@dafne/frontend-ui/components/page-content";
import { BreadcrumbLabel } from "@/components/page-breadcrumb";
import { Skeleton } from "@dafne/frontend-ui/components/skeleton";
import { CustomerForm } from "@dafne/frontend-customers/components/customer-form";
import { HiddenFields } from "@dafne/frontend-ui/components/hidden-fields";
import { customersHiddenFields } from "@/lib/hidden-fields";
import { customersTable } from "@/lib/customers-table";
import { listPaymentTermOptions } from "@dafne/frontend-payment-terms/server";
import { loadCustomer } from "../load-customer";
import { requireUser } from "@/lib/session";
import { UserRole } from "@dafne/contracts";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("customers");
  return { title: t("editMeta") };
}

export default function EditCustomerPage({
  params,
}: PageProps<"/[locale]/customers/[id]/edit">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <EditCustomer params={params} />
    </Suspense>
  );
}

async function EditCustomer({
  params,
}: Pick<PageProps<"/[locale]/customers/[id]/edit">, "params">) {
  const customer = await loadCustomer((await params).id);
  const [t, paymentTerms, user] = await Promise.all([
    getTranslations(),
    listPaymentTermOptions(customer.paymentTermId),
    requireUser(),
  ]);

  return (
    <PageContent>
      <BreadcrumbLabel
        href={`/customers/${encodeURIComponent(customer.id)}`}
        label={customer.name}
      />
      <PageContentHeader>
        <PageContentTitle>
          {t("common.editTitle", { name: customer.name })}
        </PageContentTitle>
        <PageContentDescription>
          {t("customers.editDescription")}
        </PageContentDescription>
      </PageContentHeader>
      <PageContentBody>
        {/* The fields this app hides (lib/hidden-fields.ts). */}
        <HiddenFields fields={customersHiddenFields}>
          <CustomerForm
            customer={customer}
            path={customersTable.path}
            paymentTerms={paymentTerms}
            user={{ id: user.id, role: user.role as UserRole }}
          />
        </HiddenFields>
      </PageContentBody>
    </PageContent>
  );
}
