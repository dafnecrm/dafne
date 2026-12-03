import { formOptions } from "@tanstack/react-form-nextjs";
import {
  invoiceBodySchema,
  type InvoiceStatus,
  type InvoiceBody,
  type SalesOrderItemBody,
  InvoiceItem,
  invoiceItemBodySchema,
} from "@dafne/contracts";
import { formSchema } from "@dafne/frontend-forms";
import type { InvoiceDetail } from "./types.ts";
import { type InvoicesMessageKey } from "./messages/index.ts";
import { BanknoteCheckIcon, CircleIcon, CircleXIcon, SendIcon, type LucideIcon } from "lucide-react";

/**
 * An item's form values, as a sales order's: text ("" when blank) but the
 * numbers (null when blank).
 */
export type InvoiceItemFormValues = Record<
  Exclude<keyof SalesOrderItemBody, "position" | "productId" | "quantity">,
  string
> & {
  position: number | null;
  productId: number | null;
  quantity: number | null;
};

/** Form values: every field is text, "" when blank. Keys follow the contract. */
export type InvoiceFormValues = Record<
  Exclude<keyof InvoiceBody, "items" | "status">,
  string
> & {
  items: InvoiceItemFormValues[];
  status: InvoiceStatus;
};

/**
 * The form validates with the backend's own schema (same rules and
 * messages), which turns "" in optional fields into null.
 */
export const invoiceSchema = formSchema<InvoiceFormValues>()(invoiceBodySchema);

/** Labels (message keys) of the status values: the form's, the list's (filter, column) and the badge's. */
export const STATUS_OPTIONS = [
  { value: "draft", label: "invoices.status.draft" },
  { value: "sent", label: "invoices.status.sent" },
  { value: "paid", label: "invoices.status.paid" },
  { value: "cancelled", label: "invoices.status.cancelled" },
] satisfies { value: InvoiceStatus; label: InvoicesMessageKey }[];

/**
 * Icon of each status, shown next to its label (the badge). Not in the
 * plain-data options: components can't be passed from a server page to a
 * client component, so each reads the icons itself.
 */
export const STATUS_ICONS: Record<InvoiceStatus, LucideIcon> = {
  draft: CircleIcon,
  sent: SendIcon,
  paid: BanknoteCheckIcon,
  cancelled: CircleXIcon,
};

/** Statuses an invoice can be edited from. */
export const EDITABLE_STATUSES: ReadonlySet<InvoiceStatus> = new Set<InvoiceStatus>(["draft"]);

/** Form values for a new invoice, or for editing `invoice`. */
export function invoiceFormOpts(invoice?: InvoiceDetail) {
  return formOptions({
    defaultValues: {
      customerId: invoice?.customerId?.toString() ?? "",
      salesOrderId: invoice?.salesOrderId?.toString() ?? "",
      status: invoice?.status ?? "draft",
      dueAt: invoice?.dueAt?.slice(0, 10) ?? "",
      items:
        invoice?.items.map((item) => ({
          position: item.position,
          productId: item.productId,
          quantity: item.quantity,
          uomId: item.uomId,
        })) ?? [],
      notes: invoice?.notes ?? "",
      paymentTermId: invoice?.paymentTermId ?? "",
    } satisfies InvoiceFormValues as InvoiceFormValues,
  });
}

export const invoiceItemSchema = formSchema<InvoiceItemFormValues>()(
  invoiceItemBodySchema,
);

/** Form values for a new item (all blank), or for editing `item`. */
export const invoiceItem = (item?: InvoiceItem): InvoiceItemFormValues => ({
  position: item?.position ?? null,
  productId: item?.productId ?? null,
  quantity: item?.quantity ?? null,
  // "" until a product is picked: then its base unit.
  uomId: item?.uomId ?? "",
});
