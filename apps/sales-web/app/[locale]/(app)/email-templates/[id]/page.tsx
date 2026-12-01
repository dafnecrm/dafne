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
import { EmailTemplateDetails } from "@dafne/frontend-notifications/email-templates/components/email-template-detail";
import { EmailTemplateDetailActions } from "@dafne/frontend-notifications/email-templates/components/email-template-detail-actions";
import { emailTemplatesTable } from "@/lib/email-templates-table";
import { loadEmailTemplate } from "./load-email-template";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: t("emailTemplates.singular") };
}

export default function EmailTemplatePage({
  params,
}: PageProps<"/[locale]/email-templates/[id]">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <EmailTemplateProfile params={params} />
    </Suspense>
  );
}

/** Loads the email template: its id and actions, then its details. */
async function EmailTemplateProfile({
  params,
}: Pick<PageProps<"/[locale]/email-templates/[id]">, "params">) {
  const emailTemplate = await loadEmailTemplate((await params).id);
  const t = await getTranslations();

  return (
    <PageContent>
      <BreadcrumbLabel
        href={`${emailTemplatesTable.path}/${encodeURIComponent(emailTemplate.id)}`}
        label={`${t("emailTemplates.singular")} ${emailTemplate.id}`}
      />
      <PageContentHeader>
        <PageContentTitle
          back={
            <PageContentBack
              label={t("emailTemplates.all")}
              render={<Link href={emailTemplatesTable.path} />}
            />
          }
        >
          {`${t("emailTemplates.singular")} ${emailTemplate.id}`}
        </PageContentTitle>
        <PageContentAction className="flex flex-wrap justify-end gap-2">
          <EmailTemplateDetailActions
            emailTemplate={emailTemplate}
            path={emailTemplatesTable.path}
          />
        </PageContentAction>
      </PageContentHeader>
      <PageContentBody>
        <EmailTemplateDetails emailTemplate={emailTemplate} />
      </PageContentBody>
    </PageContent>
  );
}
