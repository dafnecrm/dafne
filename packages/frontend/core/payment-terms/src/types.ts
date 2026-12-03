import type * as contracts from "@dafne/contracts";
import type { Json } from "@dafne/contracts";

/*
 * API types come from the backend's contracts (dates arrive as strings,
 * hence Json<...>), so they can't drift from what the backend returns.
 */
export type ListedPaymentTerm = Json<contracts.ListedPaymentTerm>;
export type PaymentTermsList = Json<contracts.PaymentTermsList>;
export type PaymentTermUser = Json<contracts.PaymentTermUser>;
export type PaymentTermDetail = Json<contracts.PaymentTermDetail>;

/** A payment term as the pickers show it (e.g. the customer form's). */
export interface PaymentTermOption {
  id: string;
  description: string;
}
