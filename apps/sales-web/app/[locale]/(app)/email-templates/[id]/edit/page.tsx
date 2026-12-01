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
import { EmailTemplateForm } from "@dafne/frontend-notifications/email-templates/components/email-template-form";
import { emailTemplatesTable } from "@/lib/email-templates-table";
import { loadEmailTemplate } from "../load-email-template";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: t("emailTemplates.editMeta") };
}

export default function EditEmailTemplatePage({
  params,
}: PageProps<"/[locale]/email-templates/[id]/edit">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <EditEmailTemplate params={params} />
    </Suspense>
  );
}

async function EditEmailTemplate({
  params,
}: Pick<PageProps<"/[locale]/email-templates/[id]/edit">, "params">) {
  const emailTemplate = await loadEmailTemplate((await params).id);
  const t = await getTranslations();

  return (
    <PageContent>
      <BreadcrumbLabel
        href={`${emailTemplatesTable.path}/${encodeURIComponent(emailTemplate.id)}`}
        label={`${t("emailTemplates.singular")} ${emailTemplate.id}`}
      />
      <PageContentHeader>
        <PageContentTitle>
          {t("common.editTitle", {
            name: `${t("emailTemplates.singular")} ${emailTemplate.id}`,
          })}
        </PageContentTitle>
        <PageContentDescription>
          {t("emailTemplates.editDescription")}
        </PageContentDescription>
      </PageContentHeader>
      <PageContentBody>
        <EmailTemplateForm
          emailTemplate={emailTemplate}
          path={emailTemplatesTable.path}
        />
      </PageContentBody>
    </PageContent>
  );
}
