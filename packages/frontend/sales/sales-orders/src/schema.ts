import { formOptions } from "@tanstack/react-form-nextjs";
import {
  salesOrderBodySchema,
  salesOrderItemBodySchema,
  type SalesOrderStatus,
  type SalesOrderBody,
  type SalesOrderItem,
  type SalesOrderItemBody,
} from "@dafne/contracts";
import { formSchema } from "@dafne/frontend-forms";
import type { SalesOrderDetail } from "./types.ts";
import { type SalesOrdersMessageKey } from "./messages/index.ts";
import {
  BanIcon,
  CircleCheckIcon,
  CircleIcon,
  CircleOffIcon,
  LoaderCircleIcon,
  type LucideIcon,
} from "lucide-react";

/**
 * Form values: every field is text, "" when blank (an item's `uomId`: its
 * product's base unit), except the item's numbers (`NumberField`, `ProductSelectField`: a number, null when blank).
 * Keys follow the contract.
 */
export type SalesOrderItemFormValues = Record<
  Exclude<keyof SalesOrderItemBody, "position" | "productId" | "quantity">,
  string
> & {
  position: number | null;
  productId: number | null;
  quantity: number | null;
};

export type SalesOrderFormValues = Record<
  Exclude<keyof SalesOrderBody, "items" | "status">,
  string
> & {
  items: SalesOrderItemFormValues[];
  status: SalesOrderStatus;
};

/**
 * The form validates with the backend's own schema (same rules and
 * messages), which turns "" in optional fields into null.
 */
export const salesOrderSchema =
  formSchema<SalesOrderFormValues>()(salesOrderBodySchema);

/** Labels (message keys) of the status values: the form's, the list's (filter, column) and the badge's. */
export const STATUS_OPTIONS = [
  { value: "draft", label: "salesOrders.status.draft" },
  { value: "open", label: "salesOrders.status.open" },
  { value: "completed", label: "salesOrders.status.completed" },
  { value: "cancelled", label: "salesOrders.status.cancelled" },
  { value: "rejected", label: "salesOrders.status.rejected" },
] satisfies { value: SalesOrderStatus; label: SalesOrdersMessageKey }[];

/**
 * Icon of each status, shown next to its label (the badge). Not in the
 * plain-data options: components can't be passed from a server page to a
 * client component, so each reads the icons itself.
 */
export const STATUS_ICONS: Record<SalesOrderStatus, LucideIcon> = {
  draft: CircleIcon,
  open: LoaderCircleIcon,
  completed: CircleCheckIcon,
  cancelled: CircleOffIcon,
  rejected: BanIcon,
};

/** Statuses a sales order can be edited from. */
export const EDITABLE_STATUSES: ReadonlySet<SalesOrderStatus> =
  new Set<SalesOrderStatus>(["draft", "open"]);

/** Form values for a new sales order, or for editing `salesOrder`. */
export function salesOrderFormOpts(
  salesOrder?: SalesOrderDetail,
  defaults?: { customerId?: string | null },
) {
  return formOptions({
    defaultValues: {
      notes: salesOrder?.notes ?? "",
      customerId: salesOrder
        ? String(salesOrder.customerId)
        : (defaults?.customerId ?? ""),
      typeId: String(salesOrder?.typeId) ?? "",
      items:
        salesOrder?.items.map((item) => ({
          position: item.position,
          productId: item.productId,
          quantity: item.quantity,
          uomId: item.uomId,
        })) ?? [],
      status: salesOrder?.status ?? "draft",
    } satisfies SalesOrderFormValues as SalesOrderFormValues,
  });
}

export const salesOrderItemSchema = formSchema<SalesOrderItemFormValues>()(
  salesOrderItemBodySchema,
);

/** Form values for a new item (all blank), or for editing `item`. */
export const salesOrderItem = (
  item?: SalesOrderItem,
): SalesOrderItemFormValues => ({
  position: item?.position ?? null,
  productId: item?.productId ?? null,
  quantity: item?.quantity ?? null,
  // "" until a product is picked: then its base unit.
  uomId: item?.uomId ?? "",
});
