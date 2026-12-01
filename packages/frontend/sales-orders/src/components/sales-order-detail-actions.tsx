"use client";

import {
  EllipsisVerticalIcon,
  HistoryIcon,
  PackageCheckIcon,
  PackageOpenIcon,
  PencilIcon,
  Trash2Icon,
} from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Can } from "@dafne/frontend-permissions";
import { useState, useTransition } from "react";
import { Button } from "@dafne/frontend-ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@dafne/frontend-ui/components/dropdown-menu";
import {
  CompleteSalesOrderDialog,
  DeleteSalesOrderDialog,
  OpenSalesOrderDialog,
  type SalesOrderRef,
} from "./sales-order-dialogs.tsx";
import { SalesOrderChangelogSheet } from "./sales-order-changelog.tsx";
import { DownloadPdfMenuItems } from "@dafne/frontend-documents/components/document-pdf-menu-items";
import { PdfTemplate } from "@dafne/frontend-documents/components/document-pdf-menu";
import { Spinner } from "@dafne/frontend-ui/components/spinner";
import { SALES_ORDER_EDITABLE_STATUSES } from "../sales-orders-status.ts";

/**
 * Actions on the sales order's page, in a menu (a drawer on mobile): edit (`<path>/<id>/edit`),
 * its history (in a sheet) and delete, then back to the list at `path`.
 */
export function SalesOrderDetailActions({
  salesOrder,
  path,
  pdfTemplates,
}: {
  salesOrder: SalesOrderRef;
  path: string;
  pdfTemplates: PdfTemplate[];
}) {
  const [opening, setOpening] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [history, setHistory] = useState(false);
  const t = useTranslations();
  const href = `${path}/${encodeURIComponent(salesOrder.id)}`;
  const [pending, startTransition] = useTransition();

  const steps: {
    key: string;
    label: string;
    icon: React.ComponentType;
    primary?: boolean;
    /** Moves the status itself (a spinner while it runs), no dialog. */
    moves?: boolean;
    onSelect: () => void;
  }[] = [];

  if (salesOrder.status === "draft") {
    steps.push({
      key: "open",
      label: t("salesOrders.open.action"),
      icon: PackageOpenIcon,
      moves: true,
      onSelect: () => setOpening(true),
    });
  } else if (salesOrder.status === "open") {
    steps.push({
      key: "complete",
      label: t("salesOrders.complete.action"),
      icon: PackageCheckIcon,
      moves: true,
      onSelect: () => setCompleting(true),
    });
  }

  return (
    <>
      {SALES_ORDER_EDITABLE_STATUSES.has(salesOrder.status) && <Can I="update" a="SalesOrder">
        <Button
          variant="outline"
          size="sm"
          className="hidden sm:inline-flex"
          nativeButton={false}
          render={<Link href={`${href}/edit`} />}>
          <PencilIcon />
          {t("common.edit")}
        </Button>
      </Can>}

      {steps.map(({ key, label, icon: Icon, primary, moves, onSelect }) => (
        <Button
          key={key}
          className="hidden sm:inline-flex"
          variant={primary ? "default" : "outline"}
          size="sm"
          disabled={pending}
          onClick={onSelect}
        >
          {pending && moves ? (
            <Spinner data-icon="inline-start" />
          ) : (
            <Icon data-icon="inline-start" />
          )}
          {label}
        </Button>
      ))}

      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="outline"
              size="icon-sm"
              aria-label={t("common.actionsFor", {
                name: `${t("salesOrders.singular")} ${salesOrder.id}`,
              })}
            />
          }
        >
          <EllipsisVerticalIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {SALES_ORDER_EDITABLE_STATUSES.has(salesOrder.status) || steps.length > 0 &&
            <DropdownMenuGroup className="sm:hidden">
              <DropdownMenuLabel>{t("common.actions")}</DropdownMenuLabel>
              {SALES_ORDER_EDITABLE_STATUSES.has(salesOrder.status) && (
                <Can I="update" a="SalesOrder">
                  <DropdownMenuItem render={<Link href={`${href}/edit`} />}>
                    <PencilIcon />
                    {t("common.edit")}
                  </DropdownMenuItem>
                </Can>
              )}
              {steps.length > 0 && (
                <Can I="changeStatus" a="SalesOrder">
                  {steps.map(({ key, label, icon: Icon, onSelect }) => (
                    <DropdownMenuItem
                      key={key}
                      className="sm:hidden"
                      disabled={pending}
                      onClick={onSelect}
                    >
                      <Icon />
                      {label}
                    </DropdownMenuItem>
                  ))}
                </Can>
              )}
              <DropdownMenuSeparator />
            </DropdownMenuGroup>}
          <DownloadPdfMenuItems
            resource="salesOrder"
            id={salesOrder.id}
            templates={pdfTemplates}
          />
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => setHistory(true)}>
            <HistoryIcon />
            {t("changelog.open")}
          </DropdownMenuItem>
          <Can I="delete" a="SalesOrder">
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              onClick={() => setDeleting(true)}
            >
              <Trash2Icon />
              {t("common.delete")}
            </DropdownMenuItem>
          </Can>
        </DropdownMenuContent>
      </DropdownMenu>
      {/* Outside the menu, which closes when an item is clicked. */}
      <SalesOrderChangelogSheet
        salesOrderId={salesOrder.id}
        open={history}
        onOpenChange={setHistory}
      />
      {opening && <OpenSalesOrderDialog
        salesOrder={salesOrder}
        onClose={() => setOpening(false)}
      />}
      {completing && <CompleteSalesOrderDialog
        salesOrder={salesOrder}
        onClose={() => setCompleting(false)}
      />}
      {deleting && (
        <DeleteSalesOrderDialog
          salesOrder={salesOrder}
          path={path}
          then="list"
          onClose={() => setDeleting(false)}
        />
      )}
    </>
  );
}
