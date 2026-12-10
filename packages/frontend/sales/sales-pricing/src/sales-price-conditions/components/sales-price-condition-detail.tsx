import { LinkIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Detail } from "@dafne/frontend-ui/components/detail";
import { PriceConditionDetails } from "@dafne/frontend-pricing/price-conditions/components/price-condition-detail";
import type { SalesPriceConditionDetail } from "../types.ts";

/** The details of a sales price condition: a price condition's, with the sales order type. */
export function SalesPriceConditionDetails({
  salesPriceCondition,
}: {
  salesPriceCondition: SalesPriceConditionDetail;
}) {
  const t = useTranslations();
  return (
    <PriceConditionDetails
      priceCondition={salesPriceCondition}
      scope={
        <Detail icon={LinkIcon} label={t("salesPriceConditions.fields.salesOrderTypeId")}>
          {salesPriceCondition.salesOrderType?.description ?? t("priceConditions.hints.any")}
        </Detail>
      }
    />
  );
}
