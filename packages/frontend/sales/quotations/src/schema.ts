import { formOptions } from "@tanstack/react-form-nextjs";
import {
  quotationBodySchema,
  type QuotationStatus,
  type QuotationBody,
  UserRole,
} from "@dafne/contracts";
import { formSchema } from "@dafne/frontend-forms";
import type { QuotationDetail } from "./types.ts";
import { type QuotationsMessageKey } from "./messages/index.ts";
import type { SalesOrderItemFormValues } from "@dafne/frontend-sales-orders/schema";
import {
  AlarmClockOffIcon,
  CircleCheckIcon,
  CircleIcon,
  CircleXIcon,
  SendIcon,
  type LucideIcon,
} from "lucide-react";

/**
 * Form values: every field is text, "" when blank, but the items (those of
 * a sales order's form: the same sheet edits them). Keys follow the contract.
 */
export type QuotationFormValues = Record<
  Exclude<keyof QuotationBody, "status" | "items">,
  string
> & {
  status: QuotationStatus;
  items: SalesOrderItemFormValues[];
};

/**
 * The form validates with the backend's own schema (same rules and
 * messages), which turns "" in optional fields into null.
 */
export const quotationSchema =
  formSchema<QuotationFormValues>()(quotationBodySchema);

/** Labels (message keys) of the status values: the form's, the list's (filter, column) and the badge's. */
export const STATUS_OPTIONS = [
  { value: "draft", label: "quotations.status.draft" },
  { value: "sent", label: "quotations.status.sent" },
  { value: "accepted", label: "quotations.status.accepted" },
  { value: "rejected", label: "quotations.status.rejected" },
  { value: "expired", label: "quotations.status.expired" },
] satisfies { value: QuotationStatus; label: QuotationsMessageKey }[];

/**
 * Icon of each status, shown next to its label (the badge). Not in the
 * plain-data options: components can't be passed from a server page to a
 * client component, so each reads the icons itself.
 */
export const STATUS_ICONS: Record<QuotationStatus, LucideIcon> = {
  draft: CircleIcon,
  sent: SendIcon,
  accepted: CircleCheckIcon,
  expired: AlarmClockOffIcon,
  rejected: CircleXIcon,
};

/** Statuses a quotation can be edited from. */
export const EDITABLE_STATUSES: ReadonlySet<QuotationStatus> =
  new Set<QuotationStatus>(["draft"]);

/** Form values for a new quotation, or for editing `quotation`. */
export function quotationFormOpts(
  user: { id: string, role: UserRole },
  quotation?: QuotationDetail,
  defaults?: { customerId?: string | null },
) {
  const defaultUserRoles: UserRole[] = ["backoffice", "salesrep"];
  
  return formOptions({
    defaultValues: {
      status: quotation?.status ?? "draft",
      notes: quotation?.notes ?? "",
      customerId:
        quotation?.customerId?.toString() ?? defaults?.customerId ?? "",
      typeId: quotation?.typeId ?? "",
      validUntil: quotation?.validUntil?.slice(0, 10) ?? "",
      items:
        quotation?.items.map((item) => ({
          position: item.position,
          productId: item.productId,
          quantity: item.quantity,
          uomId: item.uomId,
        })) ?? [],
      assignedToId: quotation?.assignedToId?.toString() ?? (defaultUserRoles.includes(user.role) ? user.id : ""),
    } satisfies QuotationFormValues as QuotationFormValues,
  });
}
