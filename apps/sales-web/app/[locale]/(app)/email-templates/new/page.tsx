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
import { EmailTemplateForm } from "@dafne/frontend-notifications/email-templates/components/email-template-form";
import { emailTemplatesTable } from "@/lib/email-templates-table";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: t("emailTemplates.new") };
}

export default function NewEmailTemplatePage() {
  const t = useTranslations();
  return (
    <PageContent>
      <PageContentHeader>
        <PageContentTitle>{t("emailTemplates.new")}</PageContentTitle>
        <PageContentDescription>
          {t("emailTemplates.newDescription")}
        </PageContentDescription>
      </PageContentHeader>
      <PageContentBody>
        <EmailTemplateForm path={emailTemplatesTable.path} />
      </PageContentBody>
    </PageContent>
  );
}
