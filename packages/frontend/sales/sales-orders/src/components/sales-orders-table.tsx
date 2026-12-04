"use client";

import { PackageIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Can } from "@dafne/frontend-permissions";
import { useCallback, useMemo } from "react";
import {
  createDataTableColumnHelper,
  DataTable,
  useDescribeFilters,
  type DataTableFilterControls,
} from "@dafne/frontend-data-table/table";
import { CustomerSelect } from "@dafne/frontend-customers/components/customer-select";
import { LocalDate } from "@dafne/frontend-ui/components/local-date";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@dafne/frontend-ui/components/empty";
import type { TableParams } from "@dafne/frontend-data-table";
import { type SalesOrdersTableConfig } from "../sales-orders-table.ts";
import type { ListedSalesOrder } from "../types.ts";
import { SalesOrderTableActions } from "./sales-order-table-actions.tsx";
import Link from "next/link";
import { Button } from "@dafne/frontend-ui/components/button";
import { SalesOrderTypeSelect } from "@dafne/frontend-sales-order-types/components/sales-order-type-select";
import { SalesOrderStatusBadge } from "./sales-order-status-badge.tsx";
import { QuotationSelect } from "./quotation-select.tsx";

/*
 * Columns of the sales orders table. Column ids double as the backend's
 * sort fields, so they must match `sortable` in ../sales-orders-table.ts.
 */
const col = createDataTableColumnHelper<ListedSalesOrder>();

/**
 * Translated per language; memoized, so the table sees the same columns on
 * every render. Ids link to `<path>/<id>`, the detail page. Without
 * `customersPath` there is no customer column (e.g. on a customer's page).
 */
export function useSalesOrderColumns({
  path,
  customersPath,
  quotationsPath,
}: {
  path: string;
  customersPath?: string;
  quotationsPath?: string;
}) {
  const t = useTranslations();
  return useMemo(
    () =>
      col.columns([
        col.accessor("id", {
          header: t("salesOrders.fields.id"),
          cell: ({ row }) => (
            <Link
              href={`${path}/${encodeURIComponent(row.original.id)}`}
              className="font-medium underline-offset-4 hover:underline"
            >
              {row.original.id}
            </Link>
          ),
          meta: {
            className: "w-20",
            mobile: "subtitle",
          },
        }),
        col.accessor("type", {
          header: t("salesOrders.fields.type"),
          enableSorting: false,
          cell: ({ row }) => row.original.type.description,
        }),
        col.accessor("status", {
          header: t("salesOrders.fields.status"),
          meta: { mobile: "aside" },
          cell: (info) => {
            return <SalesOrderStatusBadge status={info.getValue()} />;
          },
        }),
        ...(customersPath
          ? [
              col.accessor("customer", {
                header: t("salesOrders.fields.customer"),
                enableSorting: false,
                meta: { mobile: "title" },
                cell: ({ row }) => (
                  <Link
                    href={`${customersPath}/${encodeURIComponent(row.original.customer.id)}`}
                    className="font-medium underline-offset-4 hover:underline"
                  >
                    {row.original.customer.name}
                  </Link>
                ),
              }),
            ]
          : []),
        ...(quotationsPath
          ? [
              col.accessor("quotationId", {
                header: t("salesOrders.fields.quotationId"),
                enableSorting: false,
                cell: ({ row }) =>
                  row.original.quotationId ? (
                    <Link
                      href={`${quotationsPath}/${encodeURIComponent(row.original.quotationId)}`}
                      className="font-medium underline-offset-4 hover:underline"
                    >
                      {row.original.quotationId}
                    </Link>
                  ) : (
                    "—"
                  ),
              }),
            ]
          : []),
        col.accessor("createdAt", {
          header: t("salesOrders.fields.createdAt"),
          meta: { className: "text-right", mobile: "hidden" },
          cell: (info) => (
            <LocalDate
              value={info.getValue()}
              className="text-muted-foreground tabular-nums font-medium"
              format="dateTime"
            />
          ),
        }),
        col.accessor("itemsCount", {
          header: t("salesOrders.fields.itemsCount"),
          meta: { className: "text-right @2xl:hidden" },
          cell: ({ row }) => row.original.itemsCount ?? 0,
        }),
      ]),
    [t, path, customersPath, quotationsPath],
  );
}

/** The customer filter picks a customer by name; the URL keeps its id. */
const filterControls: DataTableFilterControls = {
  customerId: ({ value, onValueChange, label, placeholder, disabled }) => (
    <CustomerSelect
      value={value}
      onValueChange={onValueChange}
      placeholder={placeholder}
      aria-label={label}
      disabled={disabled}
      className="w-52"
    />
  ),
  typeId: ({ value, onValueChange, label, placeholder, disabled }) => (
    <SalesOrderTypeSelect
      value={value}
      onValueChange={onValueChange}
      placeholder={placeholder}
      aria-label={label}
      disabled={disabled}
      className="w-52"
    />
  ),
  quotationId: ({ value, onValueChange, label, placeholder, disabled }) => (
    <QuotationSelect
      value={value}
      onValueChange={onValueChange}
      placeholder={placeholder}
      aria-label={label}
      disabled={disabled}
      className="w-52"
    />
  ),
};

const getRowId = (salesOrder: ListedSalesOrder) => String(salesOrder.id);

/**
 * Sales orders list; the server page passes the app's config and one page of
 * sales orders.
 */
export function SalesOrdersTable({
  config,
  salesOrders,
  total,
  params,
}: {
  config: SalesOrdersTableConfig;
  salesOrders: ListedSalesOrder[];
  total: number;
  params: TableParams;
}) {
  const t = useTranslations();
  const describeFilters = useDescribeFilters();
  const columns = useSalesOrderColumns({
    path: config.path,
    customersPath: config.customersPath,
    quotationsPath: config.quotationsPath,
  });
  // Stable per path, so the table sees the same function on every render.
  const salesOrderActions = useCallback(
    (salesOrder: ListedSalesOrder) => (
      <SalesOrderTableActions salesOrder={salesOrder} path={config.path} />
    ),
    [config.path],
  );
  return (
    <DataTable
      columns={columns}
      data={salesOrders}
      getRowId={getRowId}
      config={config}
      rowActions={salesOrderActions}
      filterControls={filterControls}
      params={params}
      total={total}
      noun={t("salesOrders.noun")}
      empty={
        <Empty className="border border-solid">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <PackageIcon />
            </EmptyMedia>
            <EmptyTitle>{t("salesOrders.empty.title")}</EmptyTitle>
            <EmptyDescription>
              {Object.keys(params.filters).length
                ? t("salesOrders.empty.filtered", {
                    filter: describeFilters(params.filters, config.filters),
                  })
                : t("salesOrders.empty.none")}
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Can I="create" a="SalesOrder">
              <Button variant="outline">
                <Link
                  href={`${config.path}/new`}
                  className="flex items-center gap-2"
                >
                  {t("salesOrders.create")}
                </Link>
              </Button>
            </Can>
          </EmptyContent>
        </Empty>
      }
    />
  );
}
