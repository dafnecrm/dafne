import type * as contracts from "@dafne/contracts";
import type { Json } from "@dafne/contracts";

/*
 * API types come from the backend's contracts (dates arrive as strings,
 * hence Json<...>), so they can't drift from what the backend returns.
 */
export type ListedSalesPriceCondition =
  Json<contracts.ListedSalesPriceCondition>;
export type SalesPriceConditionsList = Json<contracts.SalesPriceConditionsList>;
export type SalesPriceConditionDetail =
  Json<contracts.SalesPriceConditionDetail>;
