"use client";

import { FileIcon } from "lucide-react";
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
import {
  type InvoicesTableConfig,
} from "../invoices-table.ts";
import type { ListedInvoice } from "../types.ts";
import { InvoiceTableActions } from "./invoice-table-actions.tsx";
import Link from "next/link";
import { InvoiceStatusBadge } from "./invoice-status-badge.tsx";

/*
 * Columns of the invoices table. Column ids double as the backend's
 * sort fields, so they must match `sortable` in ../invoices-table.ts.
 */

const col = createDataTableColumnHelper<ListedInvoice>();

/**
 * Translated per language; memoized, so the table sees the same columns on
 * every render. Ids link to `<path>/<id>`, the detail page.
 */
function useInvoiceColumns({
  path,
  customersPath,
  salesOrdersPath,
}: Pick<InvoicesTableConfig, "path" | "customersPath" | "salesOrdersPath">) {
  const t = useTranslations();
  // Labels of enum values, for their columns.
  const optionLabel = useOptionLabel();
  return useMemo(
    () =>
      col.columns([
        col.accessor("id", {
          header: t("invoices.fields.id"),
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
        col.accessor("customer", {
          header: t("invoices.fields.customer"),
          meta: { mobile: "title" },
          cell: ({ row }) => (
            <Link
              href={`${customersPath}/${encodeURIComponent(row.original.customer.id)}`}
              className="hover:underline"
            >
              {row.original.customer.name}
            </Link>
          ),
        }),
        col.accessor("salesOrder", {
          header: t("invoices.fields.salesOrder"),
          cell: ({ row }) => (
            <Link
              href={`${salesOrdersPath}/${encodeURIComponent(row.original.salesOrder.id)}`}
              className="hover:underline"
            >
              {row.original.salesOrder.id}
            </Link>
          ),
        }),
        col.accessor("status", {
          header: t("invoices.fields.status"),
          cell: (info) => <InvoiceStatusBadge status={info.getValue()} />,
        }),
        col.accessor("dueAt", {
          header: t("invoices.fields.dueAt"),
          cell: (info) => <LocalDate value={info.getValue()} format="date" />,
        }),
        col.accessor("notes", {
          header: t("invoices.fields.notes"),
          cell: (info) => info.getValue() ?? "—",
        }),
        col.accessor("createdAt", {
          header: t("invoices.fields.createdAt"),
          meta: { className: "text-right", mobile: "aside" },
          cell: (info) => (
            <LocalDate
              value={info.getValue()}
              className="text-muted-foreground tabular-nums font-medium"
            />
          ),
        }),
      ]),
    [t, optionLabel, path, customersPath, salesOrdersPath],
  );
}

const getRowId = (invoice: ListedInvoice) => String(invoice.id);

/**
 * Invoices list; the server page passes the app's config and one page
 * of invoices.
 */
export function InvoicesTable({
  config,
  invoices,
  total,
  params,
}: {
  config: InvoicesTableConfig;
  invoices: ListedInvoice[];
  total: number;
  params: TableParams;
}) {
  const t = useTranslations();
  const describeFilters = useDescribeFilters();
  const columns = useInvoiceColumns(config);
  // Stable per path, so the table sees the same function on every render.
  const invoiceActions = useCallback(
    (invoice: ListedInvoice) => (
      <InvoiceTableActions invoice={invoice} path={config.path} />
    ),
    [config.path],
  );
  return (
    <DataTable
      columns={columns}
      data={invoices}
      getRowId={getRowId}
      config={config}
      rowActions={invoiceActions}
      params={params}
      total={total}
      noun={t("invoices.noun")}
      empty={
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <FileIcon />
            </EmptyMedia>
            <EmptyTitle>{t("invoices.empty.title")}</EmptyTitle>
            <EmptyDescription>
              {Object.keys(params.filters).length
                ? t("invoices.empty.filtered", {
                    filter: describeFilters(params.filters, config.filters),
                  })
                : t("invoices.empty.none")}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      }
    />
  );
}
