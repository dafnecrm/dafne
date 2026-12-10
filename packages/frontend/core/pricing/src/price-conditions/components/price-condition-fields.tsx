"use client";

import { useTranslations } from "next-intl";
import { DetailSection } from "@dafne/frontend-ui/components/detail";
import { InputGroupAddon } from "@dafne/frontend-ui/components/input-group";
import { useOptionLabels } from "@dafne/frontend-ui/hooks/use-option-labels";
import { HashIcon, PercentIcon, RulerIcon, TagIcon, TextIcon } from "lucide-react";
import type { ReactNode } from "react";
import type { Json, UomOption } from "@dafne/contracts";
import type { PriceConditionFieldsForm } from "../form-hook.ts";
import { UOM_KIND_OPTIONS } from "../schema.ts";
import type { PriceConditionDetail } from "../types.ts";

/**
 * The fields of a price condition (docs/pricing.md), in sections: what it
 * gives, where it applies (dates, customer, product, and `scope`: an
 * area's own fields, e.g. the sales order type), and the quantity over
 * which it applies, in a unit of the kind chosen (`units`: every unit).
 */
export function PriceConditionFields({
  form,
  units,
  priceCondition,
  scope,
}: {
  form: PriceConditionFieldsForm;
  units: Json<UomOption>[];
  priceCondition?: Pick<PriceConditionDetail, "customer" | "product">;
  scope?: ReactNode;
}) {
  const t = useTranslations();
  const uomKindOptions = useOptionLabels(UOM_KIND_OPTIONS);

  return (
    <>
      <DetailSection title={t("priceConditions.sections.details")} groupVariant="grid">
        <form.AppField name="name">
          {(field) => (
            <field.TextField label={t("priceConditions.fields.name")} autoComplete="off">
              <InputGroupAddon>
                <TextIcon />
              </InputGroupAddon>
            </field.TextField>
          )}
        </form.AppField>
        <form.AppField name="discountPercent">
          {(field) => (
            <field.TextField
              label={t("priceConditions.fields.discountPercent")}
              inputMode="decimal"
              autoComplete="off"
            >
              <InputGroupAddon>
                <PercentIcon />
              </InputGroupAddon>
            </field.TextField>
          )}
        </form.AppField>
        <form.AppField name="priority">
          {(field) => (
            <field.TextField
              label={t("priceConditions.fields.priority")}
              inputMode="numeric"
              autoComplete="off"
            >
              <InputGroupAddon>
                <HashIcon />
              </InputGroupAddon>
            </field.TextField>
          )}
        </form.AppField>
        <form.AppField name="active">
          {(field) => <field.CheckboxField label={t("priceConditions.fields.active")} />}
        </form.AppField>
      </DetailSection>

      <DetailSection title={t("priceConditions.sections.validity")} groupVariant="grid">
        <form.AppField name="validFrom">
          {(field) => <field.DatePickerField label={t("priceConditions.fields.validFrom")} />}
        </form.AppField>
        <form.AppField name="validTo">
          {(field) => <field.DatePickerField label={t("priceConditions.fields.validTo")} />}
        </form.AppField>
        <form.AppField name="customerId">
          {(field) => (
            <field.CustomerSelectField
              label={t("priceConditions.fields.customerId")}
              placeholder={t("priceConditions.hints.any")}
              option={priceCondition?.customer}
            />
          )}
        </form.AppField>
        <form.AppField name="productId">
          {(field) => (
            <field.ProductSelectField
              label={t("priceConditions.fields.productId")}
              placeholder={t("priceConditions.hints.any")}
              option={priceCondition?.product}
            />
          )}
        </form.AppField>
        {scope}
      </DetailSection>

      <DetailSection title={t("priceConditions.sections.quantity")} groupVariant="grid">
        <form.AppField
          name="uomKind"
          listeners={{
            // A unit of another kind no longer fits.
            onChange: ({ value }) => {
              const unit = units.find((candidate) => candidate.id === form.getFieldValue("minQuantityUomId"));
              if (value && unit && unit.kind !== value) {
                form.setFieldValue("minQuantityUomId", null);
              }
            },
          }}
        >
          {(field) => (
            <field.SelectField
              label={t("priceConditions.fields.uomKind")}
              options={uomKindOptions}
              emptyLabel={t("priceConditions.hints.any")}
            >
              <InputGroupAddon>
                <TagIcon />
              </InputGroupAddon>
            </field.SelectField>
          )}
        </form.AppField>
        <form.AppField name="minQuantity">
          {(field) => (
            <field.TextField
              label={t("priceConditions.fields.minQuantity")}
              inputMode="decimal"
              autoComplete="off"
            >
              <InputGroupAddon>
                <HashIcon />
              </InputGroupAddon>
            </field.TextField>
          )}
        </form.AppField>
        <form.Subscribe selector={(state) => state.values.uomKind}>
          {(uomKind) => (
            <form.AppField name="minQuantityUomId">
              {(field) => (
                <field.SelectField
                  label={t("priceConditions.fields.minQuantityUomId")}
                  options={units
                    .filter((unit) => !uomKind || unit.kind === uomKind)
                    .map((unit) => ({ value: unit.id, label: `${unit.id} · ${unit.name}` }))}
                  emptyLabel="—"
                >
                  <InputGroupAddon>
                    <RulerIcon />
                  </InputGroupAddon>
                </field.SelectField>
              )}
            </form.AppField>
          )}
        </form.Subscribe>
      </DetailSection>
    </>
  );
}
