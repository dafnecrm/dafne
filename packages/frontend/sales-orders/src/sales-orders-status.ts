import { SalesOrderStatus } from "@dafne/contracts";
import { SalesOrdersMessageKey } from "./messages";
import { BanIcon, CircleCheckIcon, CircleIcon, CircleOffIcon, LoaderCircleIcon, type LucideIcon } from "lucide-react";

/** Labels (message keys) of the status values. */
export const SALES_ORDER_STATUS_OPTIONS = [
  { value: "draft", label: "salesOrders.status.draft" },
  { value: "open", label: "salesOrders.status.open" },
  { value: "completed", label: "salesOrders.status.completed" },
  { value: "cancelled", label: "salesOrders.status.cancelled" },
  { value: "rejected", label: "salesOrders.status.rejected" },
] satisfies { value: SalesOrderStatus; label: SalesOrdersMessageKey }[];

/**
 * Icon of each status, shown next to its label. No "use client" here, so server
 * components (the detail) get the icons themselves.
 */
export const SALES_ORDER_STATUS_ICONS: Record<SalesOrderStatus, LucideIcon> = {
  draft: CircleIcon,
  open: LoaderCircleIcon,
  completed: CircleCheckIcon,
  cancelled: CircleOffIcon,
  rejected: BanIcon,
};

/** Sales order editable states  */
export const SALES_ORDER_EDITABLE_STATUSES: Set<SalesOrderStatus> = new Set(["draft", "open"]);