"use client";

import { revalidateLogic } from "@tanstack/react-form-nextjs";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Button } from "@dafne/frontend-ui/components/button";
import { DetailSection } from "@dafne/frontend-ui/components/detail";
import { FieldGroup } from "@dafne/frontend-ui/components/field";
import {
  setServerError,
  TranslationFields,
  useAppForm,
  useLanguageName,
} from "@dafne/frontend-forms/client";
import { useResetOnLeave } from "@dafne/frontend-forms/client";
import { savePaymentTerm } from "../actions.ts";
import { paymentTermFormOpts, paymentTermSchema } from "../schema.ts";
import type { PaymentTermDetail } from "../types.ts";
import { TextIcon, HashIcon } from "lucide-react";
import { InputGroupAddon } from "@dafne/frontend-ui/components/input-group";

/**
 * Creates a payment term, or edits `paymentTerm`. Saving opens its page
 * (`<path>/<id>`, `path` being the app's list).
 */
export function PaymentTermForm({
  paymentTerm,
  path,
}: {
  paymentTerm?: PaymentTermDetail;
  path: string;
}) {
  const t = useTranslations();
  const languageName = useLanguageName();
  const form = useAppForm({
    ...paymentTermFormOpts(paymentTerm),
    // Validate on submit, then on every change.
    validationLogic: revalidateLogic(),
    validators: { onDynamic: paymentTermSchema },
    onSubmit: async ({ value, formApi }) => {
      // Redirects on success, so only an error comes back.
      const result = await savePaymentTerm(paymentTerm?.id ?? null, value, path);
      if (result?.error) {
        setServerError(formApi, result);
      }
    },
  });
  // The page stays mounted (hidden) after leaving it: start fresh next time.
  useResetOnLeave(form);
  const cancelHref = paymentTerm
    ? `${path}/${encodeURIComponent(paymentTerm.id)}`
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

          <DetailSection
            title={t("paymentTerms.sections.details")}
            groupVariant="grid"
          >
            {/* The fields: dafne g/sync add one <form.AppField> per field of the contract's body. */}
            <form.AppField name="id">
              {(field) => (
                <field.TextField
                  label={t("paymentTerms.fields.id")}
                  autoComplete="off"
                >
                  <InputGroupAddon>
                    <TextIcon />
                  </InputGroupAddon>
                </field.TextField>
              )}
            </form.AppField>
            <form.AppField name="description">
              {(field) => (
                <field.TextField
                  label={t("paymentTerms.fields.description")}
                  autoComplete="off"
                >
                  <InputGroupAddon>
                    <TextIcon />
                  </InputGroupAddon>
                </field.TextField>
              )}
            </form.AppField>
            <form.AppField name="days">
              {(field) => (
                <field.NumberField label={t("paymentTerms.fields.days")}>
                  <InputGroupAddon>
                    <HashIcon />
                  </InputGroupAddon>
                </field.NumberField>
              )}
            </form.AppField>
            <form.AppField name="active">
              {(field) => (
                <field.CheckboxField label={t("paymentTerms.fields.active")} />
              )}
            </form.AppField>
          </DetailSection>

          <DetailSection title={t("common.translations.title")} groupClassName="flex flex-col gap-6">
            <p className="text-muted-foreground text-sm">
              {t("common.translations.hint", { language: languageName() })}
            </p>
            <TranslationFields
              fields={[{ key: "description", label: t("paymentTerms.fields.description") }]}
            />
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
                paymentTerm ? "common.saveChanges" : "paymentTerms.create",
              )}
            />
          </div>
        </FieldGroup>
      </form.AppForm>
    </form>
  );
}
