"use client";

import { PercentIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useMemo } from "react";
import {
  createDataTableColumnHelper,
  DataTable,
  useDescribeFilters,
} from "@dafne/frontend-data-table/table";
import { LocalDate } from "@dafne/frontend-ui/components/local-date";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@dafne/frontend-ui/components/empty";
import { useOptionLabel } from "@dafne/frontend-ui/hooks/use-option-labels";
import type { TableParams } from "@dafne/frontend-data-table";
import { PRICE_CONDITION_UOM_KIND_OPTIONS } from "@dafne/frontend-pricing/price-conditions/price-conditions-table";
import type { SalesPriceConditionsTableConfig } from "../sales-price-conditions-table.ts";
import type { ListedSalesPriceCondition } from "../types.ts";
import { SalesPriceConditionTableActions } from "./sales-price-condition-table-actions.tsx";
import Link from "next/link";

/*
 * Columns of the sales price conditions table (a price condition's, labelled
 * by its messages, and the sales order type). Column ids double as the backend's
 * sort fields, so they must match `sortable` in ../price-conditions-table.ts.
 */

const col = createDataTableColumnHelper<ListedSalesPriceCondition>();

/**
 * Translated per language; memoized, so the table sees the same columns on
 * every render. Ids link to `<path>/<id>`, the detail page.
 */
function useSalesPriceConditionColumns(path: string) {
  const t = useTranslations();
  // Labels of enum values, for their columns.
  const optionLabel = useOptionLabel();
  return useMemo(
    () =>
      col.columns([
        col.accessor("id", {
          header: t("priceConditions.fields.id"),
          meta: { mobile: "subtitle" },
          cell: ({ row }) => (
            <Link
              href={`${path}/${encodeURIComponent(row.original.id)}`}
              className="font-medium underline-offset-4 hover:underline"
            >
              {row.original.id}
            </Link>
          ),
        }),
        col.accessor("name", { header: t("priceConditions.fields.name") }),
        col.accessor("priority", {
          header: t("priceConditions.fields.priority"),
          meta: { className: "text-right" },
        }),
        col.accessor("discountPercent", {
          header: t("priceConditions.fields.discountPercent"),
          meta: { className: "text-right" },
          cell: (info) => `${info.getValue()} %`,
        }),
        col.accessor("salesOrderTypeId", {
          header: t("salesPriceConditions.fields.salesOrderTypeId"),
          cell: (info) => info.getValue() ?? t("priceConditions.hints.any"),
        }),
        col.accessor("validFrom", {
          header: t("priceConditions.fields.validFrom"),
          cell: (info) => {
            const value = info.getValue();
            return value ? <LocalDate value={value} format="date" /> : "—";
          },
        }),
        col.accessor("validTo", {
          header: t("priceConditions.fields.validTo"),
          cell: (info) => {
            const value = info.getValue();
            return value ? <LocalDate value={value} format="date" /> : "—";
          },
        }),
        col.accessor("active", {
          header: t("priceConditions.fields.active"),
          cell: (info) => t(info.getValue() ? "common.yes" : "common.no"),
        }),
        col.accessor("uomKind", {
          header: t("priceConditions.fields.uomKind"),
          cell: (info) =>
            optionLabel(PRICE_CONDITION_UOM_KIND_OPTIONS, info.getValue()),
        }),
        col.accessor("minQuantity", {
          header: t("priceConditions.fields.minQuantity"),
          meta: { className: "text-right" },
          cell: (info) => info.getValue() ?? "—",
        }),
        col.accessor("createdAt", {
          header: t("priceConditions.fields.createdAt"),
          meta: { className: "text-right", mobile: "aside" },
          cell: (info) => (
            <LocalDate
              value={info.getValue()}
              className="text-muted-foreground tabular-nums font-medium"
            />
          ),
        }),
      ]),
    [t, optionLabel, path],
  );
}

const getRowId = (salesPriceCondition: ListedSalesPriceCondition) =>
  String(salesPriceCondition.id);

/**
 * Sales price conditions list; the server page passes the app's config and one page
 * of price conditions.
 */
export function SalesPriceConditionsTable({
  config,
  salesPriceConditions,
  total,
  params,
}: {
  config: SalesPriceConditionsTableConfig;
  salesPriceConditions: ListedSalesPriceCondition[];
  total: number;
  params: TableParams;
}) {
  const t = useTranslations();
  const describeFilters = useDescribeFilters();
  const columns = useSalesPriceConditionColumns(config.path);
  // Stable per path, so the table sees the same function on every render.
  const salesPriceConditionActions = useCallback(
    (salesPriceCondition: ListedSalesPriceCondition) => (
      <SalesPriceConditionTableActions
        salesPriceCondition={salesPriceCondition}
        path={config.path}
      />
    ),
    [config.path],
  );
  return (
    <DataTable
      columns={columns}
      data={salesPriceConditions}
      getRowId={getRowId}
      config={config}
      rowActions={salesPriceConditionActions}
      params={params}
      total={total}
      noun={t("salesPriceConditions.noun")}
      empty={
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <PercentIcon />
            </EmptyMedia>
            <EmptyTitle>{t("salesPriceConditions.empty.title")}</EmptyTitle>
            <EmptyDescription>
              {Object.keys(params.filters).length
                ? t("salesPriceConditions.empty.filtered", {
                    filter: describeFilters(params.filters, config.filters),
                  })
                : t("salesPriceConditions.empty.none")}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      }
    />
  );
}
