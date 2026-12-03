"use client";

import { CalendarClockIcon } from "lucide-react";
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
import type { PaymentTermsTableConfig } from "../payment-terms-table.ts";
import type { ListedPaymentTerm } from "../types.ts";
import { PaymentTermTableActions } from "./payment-term-table-actions.tsx";
import Link from "next/link";

/*
 * Columns of the payment terms table. Column ids double as the backend's
 * sort fields, so they must match `sortable` in ../payment-terms-table.ts.
 */

const col = createDataTableColumnHelper<ListedPaymentTerm>();

/**
 * Translated per language; memoized, so the table sees the same columns on
 * every render. Ids link to `<path>/<id>`, the detail page.
 */
function usePaymentTermColumns(path: string) {
  const t = useTranslations();
  // Labels of enum values, for their columns.
  const optionLabel = useOptionLabel();
  return useMemo(
    () =>
      col.columns([
        col.accessor("id", {
          header: t("paymentTerms.fields.id"),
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
        col.accessor("description", {
          header: t("paymentTerms.fields.description"),
        }),
        col.accessor("days", {
          header: t("paymentTerms.fields.days"),
          meta: { className: "text-right" },
        }),
        col.accessor("active", {
          header: t("paymentTerms.fields.active"),
          cell: (info) =>
            info.getValue() === null
              ? "—"
              : t(info.getValue() ? "common.yes" : "common.no"),
        }),
        col.accessor("createdAt", {
          header: t("paymentTerms.fields.createdAt"),
          meta: { className: "text-right", mobile: "aside" },
          cell: (info) => (
            <LocalDate
              value={info.getValue()}
              className="text-muted-foreground"
            />
          ),
        }),
      ]),
    [t, optionLabel, path],
  );
}

const getRowId = (paymentTerm: ListedPaymentTerm) => String(paymentTerm.id);

/**
 * Payment terms list; the server page passes the app's config and one page
 * of payment terms.
 */
export function PaymentTermsTable({
  config,
  paymentTerms,
  total,
  params,
}: {
  config: PaymentTermsTableConfig;
  paymentTerms: ListedPaymentTerm[];
  total: number;
  params: TableParams;
}) {
  const t = useTranslations();
  const describeFilters = useDescribeFilters();
  const columns = usePaymentTermColumns(config.path);
  // Stable per path, so the table sees the same function on every render.
  const paymentTermActions = useCallback(
    (paymentTerm: ListedPaymentTerm) => (
      <PaymentTermTableActions paymentTerm={paymentTerm} path={config.path} />
    ),
    [config.path],
  );
  return (
    <DataTable
      columns={columns}
      data={paymentTerms}
      getRowId={getRowId}
      config={config}
      rowActions={paymentTermActions}
      params={params}
      total={total}
      noun={t("paymentTerms.noun")}
      empty={
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <CalendarClockIcon />
            </EmptyMedia>
            <EmptyTitle>{t("paymentTerms.empty.title")}</EmptyTitle>
            <EmptyDescription>
              {Object.keys(params.filters).length
                ? t("paymentTerms.empty.filtered", {
                    filter: describeFilters(params.filters, config.filters),
                  })
                : t("paymentTerms.empty.none")}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      }
    />
  );
}
