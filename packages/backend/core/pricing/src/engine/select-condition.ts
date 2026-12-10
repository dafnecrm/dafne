import type { PriceConditionUomKind } from '@dafne/contracts';

/** A price condition as the engine weighs it (its core dimensions). */
export interface CandidateCondition {
  id: number;
  priority: number;
  discountPercent: number;
  productId: number | null;
  uomKind: PriceConditionUomKind | null;
  minQuantity: number | null;
  minQuantityUomId: string | null;
  /** How many of its dimensions are set, the areas' included. */
  specificity: number;
}

/** An item to price: its product, base unit and quantity in it. */
export interface PricingItem {
  productId: number;
  baseUomId: string;
  baseUomKind: string;
  baseQuantity: number;
  /** The quantity in another unit; undefined when the base unit doesn't convert to it. */
  quantityIn: (uomId: string) => number | undefined;
}

/** How many of the core dimensions a condition sets (the dates and customer included). */
export function coreSpecificity(condition: {
  validFrom: Date | null;
  validTo: Date | null;
  customerId: number | null;
  productId: number | null;
  uomKind: string | null;
  minQuantity: number | null;
}): number {
  return [
    condition.validFrom ?? condition.validTo,
    condition.customerId,
    condition.productId,
    condition.uomKind,
    condition.minQuantity,
  ].filter((value) => value !== null && value !== undefined).length;
}

/**
 * Whether a condition the query kept (dates, customer, areas) matches the
 * item: its product, the kind of the product's base unit, and a quantity
 * greater than `minQuantity` once in that unit (no match when the base
 * unit doesn't convert to it).
 */
export function matches(condition: CandidateCondition, item: PricingItem): boolean {
  if (condition.productId !== null && condition.productId !== item.productId) {
    return false;
  }
  if (condition.uomKind !== null && condition.uomKind !== item.baseUomKind) {
    return false;
  }
  if (condition.minQuantity !== null && condition.minQuantityUomId !== null) {
    const quantity = item.quantityIn(condition.minQuantityUomId);
    if (quantity === undefined) {
      return false;
    }
    // A tiny epsilon: 10 kg entered as 10000 g is 10 kg, not more.
    if (!(quantity - condition.minQuantity > 1e-9 * Math.max(1, Math.abs(quantity)))) {
      return false;
    }
  }
  return true;
}

/**
 * The condition that prices the item, or null: among the matching ones the
 * highest priority, then the most specific, then the biggest discount,
 * then the lowest id (the oldest).
 */
export function selectCondition<C extends CandidateCondition>(
  candidates: readonly C[],
  item: PricingItem,
): C | null {
  let best: C | null = null;
  for (const candidate of candidates) {
    if (!matches(candidate, item)) {
      continue;
    }
    if (!best || beats(candidate, best)) {
      best = candidate;
    }
  }
  return best;
}

function beats(a: CandidateCondition, b: CandidateCondition): boolean {
  if (a.priority !== b.priority) {
    return a.priority > b.priority;
  }
  if (a.specificity !== b.specificity) {
    return a.specificity > b.specificity;
  }
  if (a.discountPercent !== b.discountPercent) {
    return a.discountPercent > b.discountPercent;
  }
  return a.id < b.id;
}
