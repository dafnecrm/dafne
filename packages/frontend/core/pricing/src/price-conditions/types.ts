import type * as contracts from "@dafne/contracts";
import type { Json } from "@dafne/contracts";

/*
 * API types come from the backend's contracts (dates arrive as strings,
 * hence Json<...>), so they can't drift from what the backend returns.
 */
export type ListedPriceCondition = Json<contracts.ListedPriceCondition>;
export type PriceConditionsList = Json<contracts.PriceConditionsList>;
export type PriceConditionDetail = Json<contracts.PriceConditionDetail>;
