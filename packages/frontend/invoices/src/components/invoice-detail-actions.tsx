"use client";

import {
  CircleXIcon,
  EllipsisVerticalIcon,
  HistoryIcon,
  PencilIcon,
  SendIcon,
  Trash2Icon,
} from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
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
import { DeleteInvoiceDialog, MarkInvoiceAsCancelledDialog, MarkInvoiceAsPaidDialog, MarkInvoiceAsSentDialog, type InvoiceRef } from "./invoice-dialogs.tsx";
import { InvoiceChangelogSheet } from "./invoice-changelog.tsx";
import { Can } from "@dafne/frontend-permissions";
import { DownloadPdfMenuItems } from "@dafne/frontend-documents/components/document-pdf-menu-items";
import { PdfTemplate } from "@dafne/frontend-documents/components/document-pdf-menu";
import { Spinner } from "@dafne/frontend-ui/components/spinner";
import { INVOICE_EDITABLE_STATUSES } from "../invoice-status.ts";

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
  const [sending, setSending] = useState(false);
  const [paying, setPaying] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [history, setHistory] = useState(false);
  const t = useTranslations();
  const [pending, startTransition] = useTransition();
  const href = `${path}/${encodeURIComponent(invoice.id)}`;

  const steps: {
    key: string;
    label: string;
    icon: React.ComponentType;
    primary?: boolean;
    /** Moves the status itself (a spinner while it runs), no dialog. */
    moves?: boolean;
    onSelect: () => void;
  }[] = [];

  if (invoice.nextStatuses.includes("sent")) {
    steps.push({
      key: "sent",
      label: t("invoices.sent.action"),
      icon: SendIcon,
      moves: true,
      primary: true,
      onSelect: () => setSending(true),
    });
  }

  if (invoice.nextStatuses.includes("cancelled")) {
    steps.push({
      key: "cancelled",
      label: t("invoices.cancelled.action"),
      icon: CircleXIcon,
      moves: true,
      onSelect: () => setCancelling(true),
    });
  }

  if (invoice.nextStatuses.includes("paid")) {
    steps.push({
      key: "paid",
      label: t("invoices.paid.action"),
      icon: SendIcon,
      moves: true,
      primary: true,
      onSelect: () => setPaying(true),
    });
  }

  return (
    <>
      {INVOICE_EDITABLE_STATUSES.has(invoice.status) && <Can I="update" a="Invoice">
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
                name: `${t("invoices.singular")} ${invoice.id}`,
              })}
            />
          }
        >
          <EllipsisVerticalIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {INVOICE_EDITABLE_STATUSES.has(invoice.status) || steps.length > 0 && <DropdownMenuGroup className="sm:hidden">
            <DropdownMenuLabel>{t("common.actions")}</DropdownMenuLabel>
            {INVOICE_EDITABLE_STATUSES.has(invoice.status) && <Can I="update" a="Invoice">
              <DropdownMenuItem render={<Link href={`${href}/edit`} />}>
                <PencilIcon />
                {t("common.edit")}
              </DropdownMenuItem>
            </Can>}
            {steps.length > 0 && (
              <Can I="changeStatus" a="Invoice">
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
          </DropdownMenuGroup>}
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
      {sending && (
        <MarkInvoiceAsSentDialog
          invoice={invoice}
          onClose={() => setSending(false)}
        />
      )}
      {paying && (
        <MarkInvoiceAsPaidDialog
          invoice={invoice}
          onClose={() => setPaying(false)}
        />
      )}
      {cancelling && (
        <MarkInvoiceAsCancelledDialog
          invoice={invoice}
          onClose={() => setCancelling(false)}
        />
      )}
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
