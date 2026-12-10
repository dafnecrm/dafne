import type { AnyExecutor } from '@dafne/backend-database';

/**
 * What an area knows of the document being priced, besides the customer
 * (e.g. `{ salesOrderTypeId }` for sales): its dimensions read it.
 */
export type PricingAttributes = Readonly<Record<string, unknown>>;

/** How a dimension judges one candidate condition. */
export interface DimensionVerdict {
  /** False drops the condition. */
  matches: boolean;
  /** How many of the dimension's fields the condition sets: ties go to the most specific. */
  specificity: number;
}

/**
 * An area's dimension of the price conditions (e.g. the sales order type),
 * kept in a table of its own keyed by the core condition. Added with
 * `PricingModule.forFeature`, it judges the candidates `PricingService`
 * found: a condition it has no row for matches with specificity 0 (it can
 * be left out of the result).
 */
export interface PricingDimension {
  evaluate(
    conditionIds: number[],
    attributes: PricingAttributes,
    db: AnyExecutor,
  ): Promise<Map<number, DimensionVerdict>>;
}
