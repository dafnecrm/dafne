import {
  AlarmClockOffIcon,
  CircleCheckIcon,
  CircleIcon,
  CircleXIcon,
  LucideIcon,
  SendIcon,
} from "lucide-react";
import { QuotationStatus } from "@dafne/contracts";
import { QuotationsMessageKey } from "./messages";

/** Editable states for a quotation */
export const QUOTATION_EDITABLE_STATUSES: Set<QuotationStatus> = new Set([
  "draft",
]);

/** Quotation status icons */
export const QUOTATION_STATUS_ICONS: Record<QuotationStatus, LucideIcon> = {
  draft: CircleIcon,
  sent: SendIcon,
  accepted: CircleCheckIcon,
  expired: AlarmClockOffIcon,
  rejected: CircleXIcon,
};

/** Labels (message keys) of the status values. */
export const QUOTATION_STATUS_OPTIONS = [
  { value: "draft", label: "quotations.status.draft" },
  { value: "sent", label: "quotations.status.sent" },
  { value: "accepted", label: "quotations.status.accepted" },
  { value: "rejected", label: "quotations.status.rejected" },
  { value: "expired", label: "quotations.status.expired" },
] satisfies { value: QuotationStatus; label: QuotationsMessageKey }[];