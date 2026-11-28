"use client";

import { defineDataTable, type TableParams } from "@dafne/frontend-data-table";
import {
  createDataTableColumnHelper,
  DataTable,
} from "@dafne/frontend-data-table/table";
import {
  Empty, EmptyContent, EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle
} from "@dafne/frontend-ui/components/empty";
import { CircleAlertIcon, MapPinIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { multiplyDecimal } from "@dafne/contracts";
import { formatCurrency } from "@dafne/frontend-ui/lib/currencies";
import { type ReactNode, useMemo } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@dafne/frontend-ui/components/tooltip";
import Link from "next/link";

/**
 * A row: an item of the saved invoice (`InvoiceDetailItem`) or of the
 * form (no product while blank, its name when known).
 */
export interface InvoiceItemRow {
  position: number | null;
  productId: number | null;
  quantity: number | null;
  /** The quantity's unit; "" or null for the product's base unit. */
  uomId?: string | null;
  product?: { name: string };
  /** The item's price (the product's × the base quantity), when known. */
  price?: number;
}

const col = createDataTableColumnHelper<InvoiceItemRow>();

/** The columns; with `productsPath`, the product links to `<productsPath>/<id>`. */
function useInvoiceItemColumns({ productsPath }: { productsPath?: string }) {
  const t = useTranslations();
  const locale = useLocale();
  return useMemo(
    () =>
      col.columns([
        col.accessor("position", {
          header: t("salesOrders.items.fields.position"),
          meta: { mobile: "subtitle" },
          cell: ({ row }) => row.original.position,
        }),
        col.accessor((item) => item.product?.name ?? item.productId, {
          id: "products",
          header: t("salesOrders.items.fields.productId"),
          meta: { mobile: "title" },
          cell: ({ row, getValue }) =>
            productsPath && row.original.productId != null ? (
              <Link
                href={`${productsPath}/${encodeURIComponent(row.original.productId)}`}
                className="hover:underline"
              >
                {getValue()}
              </Link>
            ) : (
              getValue()
            ),
        }),
        col.accessor("quantity", {
          header: t("salesOrders.items.fields.quantity"),
          cell: ({ row }) =>
            [row.original.quantity, row.original.uomId].filter((part) => part != null && part !== "").join(" "),
        }),
        col.accessor("price", {
          header: t("salesOrders.items.fields.price"),
          meta: { className: "text-right", mobile: "aside" },
          cell: ({ row }) => row.original.price == null
            ? "—"
            : formatCurrency(row.original.price, locale)
        }),
      ]),
    [t, locale, productsPath],
  );
}

/**
 * A sales order's items. With `productsPath` (the app's products list),
 * each product links to its page.
 */
export function InvoiceItemTable({
  items,
  rowActions,
  emptyContent,
  productsPath,
  bordered,
}: {
  items: InvoiceItemRow[];
  rowActions?: (row: InvoiceItemRow, index: number) => ReactNode;
  emptyContent?: ReactNode;
  productsPath?: string;
  /** Rounded border around the table; off inside a bordered section. */
  bordered?: boolean;
}) {
  const t = useTranslations();
  const columns = useInvoiceItemColumns({ productsPath });
  const params: TableParams = {
    filters: {},
    page: 1,
    pageSize: 5,
    offset: 0,
    sort: { id: "position", desc: false },
  };

  const tableConfig = defineDataTable({
    defaultSort: { id: "position", desc: false },
    sortable: ["position"],
    pageSizes: [5],
  });

  return (
    <DataTable
      columns={columns}
      data={items}
      total={items?.length ?? 0}
      params={params}
      config={tableConfig}
      manualPagination={false}
      manualSorting={false}
      rowActions={rowActions}
      bordered={bordered}
      empty={
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <MapPinIcon />
            </EmptyMedia>
            <EmptyTitle>{t("salesOrders.items.none")} </EmptyTitle>
            <EmptyDescription>
              {t("salesOrders.items.noneDetail")}{" "}
            </EmptyDescription>
          </EmptyHeader>
          {emptyContent && <EmptyContent>
            {emptyContent}
          </EmptyContent>}
        </Empty>
      }
    />
  );
}
