"use client";

import { revalidateLogic } from "@tanstack/react-form-nextjs";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@dafne/frontend-ui/components/button";
import { DetailSection } from "@dafne/frontend-ui/components/detail";
import {
  FieldDescription,
  FieldGroup,
} from "@dafne/frontend-ui/components/field";
import { setServerError, useAppForm } from "@dafne/frontend-forms/client";
import { useResetOnLeave } from "@dafne/frontend-forms/client";
import { saveEmailTemplate } from "../actions.ts";
import {
  emailTemplateFormOpts,
  emailTemplateSchema,
  EVENT_OPTIONS,
} from "../schema.ts";
import { EMAIL_TEMPLATE_LANGUAGE_OPTIONS } from "../email-templates-table.ts";
import type { EmailTemplateDetail } from "../types.ts";
import { LanguagesIcon, LinkIcon, TagIcon, TextIcon } from "lucide-react";
import { InputGroupAddon } from "@dafne/frontend-ui/components/input-group";
import { useOptionLabels } from "@dafne/frontend-ui/hooks/use-option-labels";

/**
 * Creates an email template, or edits `emailTemplate`. Saving opens the email template's page
 * (`<path>/<id>`, `path` being the app's email templates list).
 */
export function EmailTemplateForm({
  emailTemplate,
  path,
}: {
  emailTemplate?: EmailTemplateDetail;
  path: string;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const eventOptions = useOptionLabels(EVENT_OPTIONS);
  const languageOptions = useOptionLabels(EMAIL_TEMPLATE_LANGUAGE_OPTIONS);
  const form = useAppForm({
    ...emailTemplateFormOpts(emailTemplate, locale),
    // Validate on submit, then on every change.
    validationLogic: revalidateLogic(),
    validators: { onDynamic: emailTemplateSchema },
    onSubmit: async ({ value, formApi }) => {
      // Redirects on success, so only an error comes back.
      const result = await saveEmailTemplate(
        emailTemplate?.id ?? null,
        value,
        path,
      );
      if (result?.error) {
        setServerError(formApi, result);
      }
    },
  });
  // The page stays mounted (hidden) after leaving it: start fresh next time.
  useResetOnLeave(form);
  const cancelHref = emailTemplate
    ? `${path}/${encodeURIComponent(emailTemplate.id)}`
    : path;

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        form.handleSubmit();
      }}
    >
      <form.AppForm>
        <FieldGroup>
          <form.FormErrors />
          <FieldDescription>{t("emailTemplates.hint")}</FieldDescription>

          <DetailSection
            title={t("emailTemplates.sections.details")}
            groupVariant="grid"
          >
            {/* The fields: dafne g/sync add one <form.AppField> per field of the contract's body. */}
            <form.AppField name="event">
              {(field) => (
                <field.SelectField
                  label={t("emailTemplates.fields.event")}
                  options={eventOptions}
                >
                  <InputGroupAddon>
                    <TagIcon />
                  </InputGroupAddon>
                </field.SelectField>
              )}
            </form.AppField>
            <form.AppField name="language">
              {(field) => (
                <field.SelectField
                  label={t("emailTemplates.fields.language")}
                  options={languageOptions}
                >
                  <InputGroupAddon>
                    <LanguagesIcon />
                  </InputGroupAddon>
                </field.SelectField>
              )}
            </form.AppField>
            <form.AppField name="resendTemplateId">
              {(field) => (
                <field.TextField
                  label={t("emailTemplates.fields.resendTemplateId")}
                  autoComplete="off"
                >
                  <InputGroupAddon>
                    <LinkIcon />
                  </InputGroupAddon>
                </field.TextField>
              )}
            </form.AppField>
            <form.AppField name="description">
              {(field) => (
                <field.TextField
                  label={t("emailTemplates.fields.description")}
                  autoComplete="off"
                >
                  <InputGroupAddon>
                    <TextIcon />
                  </InputGroupAddon>
                </field.TextField>
              )}
            </form.AppField>
          </DetailSection>

          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              nativeButton={false}
              render={<Link href={cancelHref} />}
            >
              {t("common.cancel")}
            </Button>
            <form.SubmitButton
              label={t(
                emailTemplate ? "common.saveChanges" : "emailTemplates.create",
              )}
            />
          </div>
        </FieldGroup>
      </form.AppForm>
    </form>
  );
}
