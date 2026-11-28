import type * as contracts from "@dafne/contracts";
import type { Json } from "@dafne/contracts";

/*
 * API types come from the backend's contracts (dates arrive as strings,
 * hence Json<...>), so they can't drift from what the backend returns.
 */
export type ListedInvoice = Json<contracts.ListedInvoice>;
export type InvoicesList = Json<contracts.InvoicesList>;
export type InvoiceUser = Json<contracts.InvoiceUser>;
export type InvoiceDetail = Json<contracts.InvoiceDetail>;
