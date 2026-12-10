"use client";

import { revalidateLogic } from "@tanstack/react-form-nextjs";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { Json, UomOption } from "@dafne/contracts";
import { Button } from "@dafne/frontend-ui/components/button";
import { FieldGroup } from "@dafne/frontend-ui/components/field";
import { setServerError, useResetOnLeave } from "@dafne/frontend-forms/client";
import type { PriceConditionFieldsForm } from "@dafne/frontend-pricing/price-conditions/form-hook";
import { PriceConditionFields } from "@dafne/frontend-pricing/price-conditions/components/price-condition-fields";
import { saveSalesPriceCondition } from "../actions.ts";
import { useAppForm } from "../form-hook.ts";
import { salesPriceConditionFormOpts, salesPriceConditionSchema } from "../schema.ts";
import type { SalesPriceConditionDetail } from "../types.ts";

/**
 * Creates a sales price condition, or edits `salesPriceCondition`: a price
 * condition's fields plus the sales order type. `units`: every unit, for
 * the quantity's. Saving opens its page (`<path>/<id>`, `path` being the
 * app's sales price conditions list).
 */
export function SalesPriceConditionForm({
  salesPriceCondition,
  units,
  path,
}: {
  salesPriceCondition?: SalesPriceConditionDetail;
  units: Json<UomOption>[];
  path: string;
}) {
  const t = useTranslations();
  const form = useAppForm({
    ...salesPriceConditionFormOpts(salesPriceCondition),
    // Validate on submit, then on every change.
    validationLogic: revalidateLogic(),
    validators: { onDynamic: salesPriceConditionSchema },
    onSubmit: async ({ value, formApi }) => {
      // Redirects on success, so only an error comes back.
      const result = await saveSalesPriceCondition(salesPriceCondition?.id ?? null, value, path);
      if (result?.error) {
        setServerError(formApi, result);
      }
    },
  });
  // The page stays mounted (hidden) after leaving it: start fresh next time.
  useResetOnLeave(form);
  const cancelHref = salesPriceCondition
    ? `${path}/${encodeURIComponent(salesPriceCondition.id)}`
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
          <PriceConditionFields
            // Its values are a price condition's and more: the shared fields fit it.
            form={form as unknown as PriceConditionFieldsForm}
            units={units}
            priceCondition={salesPriceCondition}
            scope={
              <form.AppField name="salesOrderTypeId">
                {(field) => (
                  <field.SalesOrderTypeSelectField
                    label={t("salesPriceConditions.fields.salesOrderTypeId")}
                    placeholder={t("priceConditions.hints.any")}
                    option={salesPriceCondition?.salesOrderType}
                  />
                )}
              </form.AppField>
            }
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" nativeButton={false} render={<Link href={cancelHref} />}>
              {t("common.cancel")}
            </Button>
            <form.SubmitButton
              label={t(salesPriceCondition ? "common.saveChanges" : "salesPriceConditions.create")}
            />
          </div>
        </FieldGroup>
      </form.AppForm>
    </form>
  );
}
