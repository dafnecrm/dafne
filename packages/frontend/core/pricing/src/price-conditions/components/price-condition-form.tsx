"use client";

import { revalidateLogic } from "@tanstack/react-form-nextjs";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { Json, UomOption } from "@dafne/contracts";
import { Button } from "@dafne/frontend-ui/components/button";
import { FieldGroup } from "@dafne/frontend-ui/components/field";
import { setServerError, useResetOnLeave } from "@dafne/frontend-forms/client";
import { savePriceCondition } from "../actions.ts";
import { useAppForm } from "../form-hook.ts";
import { priceConditionFormOpts, priceConditionSchema } from "../schema.ts";
import type { PriceConditionDetail } from "../types.ts";
import { PriceConditionFields } from "./price-condition-fields.tsx";

/**
 * Creates a price condition, or edits `priceCondition`. `units`: every
 * unit, for the quantity's. Saving opens the price condition's page
 * (`<path>/<id>`, `path` being the app's price conditions list).
 */
export function PriceConditionForm({
  priceCondition,
  units,
  path,
}: {
  priceCondition?: PriceConditionDetail;
  units: Json<UomOption>[];
  path: string;
}) {
  const t = useTranslations();
  const form = useAppForm({
    ...priceConditionFormOpts(priceCondition),
    // Validate on submit, then on every change.
    validationLogic: revalidateLogic(),
    validators: { onDynamic: priceConditionSchema },
    onSubmit: async ({ value, formApi }) => {
      // Redirects on success, so only an error comes back.
      const result = await savePriceCondition(priceCondition?.id ?? null, value, path);
      if (result?.error) {
        setServerError(formApi, result);
      }
    },
  });
  // The page stays mounted (hidden) after leaving it: start fresh next time.
  useResetOnLeave(form);
  const cancelHref = priceCondition ? `${path}/${encodeURIComponent(priceCondition.id)}` : path;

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
          <PriceConditionFields form={form} units={units} priceCondition={priceCondition} />
          <div className="flex justify-end gap-2">
            <Button variant="outline" nativeButton={false} render={<Link href={cancelHref} />}>
              {t("common.cancel")}
            </Button>
            <form.SubmitButton
              label={t(priceCondition ? "common.saveChanges" : "priceConditions.create")}
            />
          </div>
        </FieldGroup>
      </form.AppForm>
    </form>
  );
}
