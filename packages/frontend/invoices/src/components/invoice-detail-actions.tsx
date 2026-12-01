"use client";

import {
  EllipsisVerticalIcon,
  HistoryIcon,
  PencilIcon,
  Trash2Icon,
} from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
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
import { DeleteInvoiceDialog, type InvoiceRef } from "./invoice-dialogs.tsx";
import { InvoiceChangelogSheet } from "./invoice-changelog.tsx";
import { Can } from "@dafne/frontend-permissions";
import { DownloadPdfMenuItems } from "@dafne/frontend-documents/components/document-pdf-menu-items";
import { PdfTemplate } from "@dafne/frontend-documents/components/document-pdf-menu";

/**
 * Actions on the invoice's page, in a menu: edit (`<path>/<id>/edit`),
 * its history (in a sheet) and delete, then back to the list at `path`.
 */
export function InvoiceDetailActions({
  invoice,
  path,
  pdfTemplates,
}: {
  invoice: InvoiceRef;
  path: string;
  pdfTemplates: PdfTemplate[];
}) {
  const [deleting, setDeleting] = useState(false);
  const [history, setHistory] = useState(false);
  const t = useTranslations();
  const href = `${path}/${encodeURIComponent(invoice.id)}`;

  return (
    <>
      <Can I="update" a="Invoice">
        <Button
          variant="outline"
          size="sm"
          nativeButton={false}
          className="hidden sm:inline-flex"
          render={<Link href={`${href}/edit`} />}
        >
          <PencilIcon />
          {t("common.edit")}
        </Button>
      </Can>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="outline"
              size="icon-sm"
              aria-label={t("common.actionsFor", {
                name: `${t("invoices.singular")} ${invoice.id}`,
              })}
            />
          }
        >
          <EllipsisVerticalIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuGroup className="sm:hidden">
            <DropdownMenuLabel>{t("common.actions")}</DropdownMenuLabel>
            <DropdownMenuItem render={<Link href={`${href}/edit`} />}>
              <PencilIcon />
              {t("common.edit")}
            </DropdownMenuItem>
          </DropdownMenuGroup>
          <DownloadPdfMenuItems
            resource="invoice"
            id={invoice.id}
            templates={pdfTemplates}
          />
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => setHistory(true)}>
            <HistoryIcon />
            {t("changelog.open")}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            variant="destructive"
            onClick={() => setDeleting(true)}
          >
            <Trash2Icon />
            {t("common.delete")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {/* Outside the menu, which closes when an item is clicked. */}
      <InvoiceChangelogSheet
        invoiceId={invoice.id}
        open={history}
        onOpenChange={setHistory}
      />
      {deleting && (
        <DeleteInvoiceDialog
          invoice={invoice}
          path={path}
          then="list"
          onClose={() => setDeleting(false)}
        />
      )}
    </>
  );
}
