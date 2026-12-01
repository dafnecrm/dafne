import { InvoiceStatus } from "@dafne/contracts";
import { InvoicesMessageKey } from "./messages";
import { BanknoteCheckIcon, CircleIcon, CircleXIcon, LucideIcon, SendIcon } from "lucide-react";

/** Editable states for an invoice */
export const INVOICE_EDITABLE_STATUSES: Set<InvoiceStatus> = new Set([
  "draft",
]);

/** Labels (message keys) of the status values. */
export const INVOICE_STATUS_OPTIONS = [
  { value: "draft", label: "invoices.status.draft" },
  { value: "sent", label: "invoices.status.sent" },
  { value: "paid", label: "invoices.status.paid" },
  { value: "cancelled", label: "invoices.status.cancelled" },
] satisfies { value: InvoiceStatus; label: InvoicesMessageKey }[];

/** Invoice status icons */
export const INVOICE_STATUS_ICONS: Record<InvoiceStatus, LucideIcon> = {
  draft: CircleIcon,
  sent: SendIcon,
  paid: BanknoteCheckIcon,
  cancelled: CircleXIcon,
};