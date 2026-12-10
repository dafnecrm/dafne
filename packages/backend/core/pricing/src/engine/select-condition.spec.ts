import { coreSpecificity, matches, selectCondition, type CandidateCondition, type PricingItem } from './select-condition.js';

/** A condition setting only what `fields` gives: every item matches it otherwise. */
const condition = (id: number, fields: Partial<CandidateCondition> = {}): CandidateCondition => ({
  id,
  priority: 0,
  discountPercent: 10,
  productId: null,
  uomKind: null,
  minQuantity: null,
  minQuantityUomId: null,
  specificity: 0,
  ...fields,
});

/** g and kg: 1 kg = 1000 g. pc doesn't convert to them. */
const KG_IN_G = 1000;

/** An item of product 1 in kg, or of product 2 in pieces. */
const weighed = (kg: number): PricingItem => ({
  productId: 1,
  baseUomId: 'kg',
  baseUomKind: 'weight',
  baseQuantity: kg,
  quantityIn: (uomId) => ({ kg, g: kg * KG_IN_G })[uomId],
});
const counted = (pieces: number): PricingItem => ({
  productId: 2,
  baseUomId: 'pc',
  baseUomKind: 'count',
  baseQuantity: pieces,
  quantityIn: (uomId) => (uomId === 'pc' ? pieces : undefined),
});

describe('matches', () => {
  it('matches an item of the product, or any without one', () => {
    expect(matches(condition(1), weighed(1))).toBe(true);
    expect(matches(condition(1, { productId: 1 }), weighed(1))).toBe(true);
    expect(matches(condition(1, { productId: 2 }), weighed(1))).toBe(false);
  });

  it('matches the kind of the base unit', () => {
    expect(matches(condition(1, { uomKind: 'weight' }), weighed(1))).toBe(true);
    expect(matches(condition(1, { uomKind: 'weight' }), counted(1))).toBe(false);
  });

  it('needs a quantity greater than the minimum, in its unit', () => {
    const over10kg = condition(1, { uomKind: 'weight', minQuantity: 10, minQuantityUomId: 'kg' });
    expect(matches(over10kg, weighed(12))).toBe(true);
    // "Greater than": exactly 10 kg isn't.
    expect(matches(over10kg, weighed(10))).toBe(false);
    expect(matches(over10kg, weighed(9))).toBe(false);
  });

  it('converts the quantity to the unit of the minimum', () => {
    const over500g = condition(1, { minQuantity: 500, minQuantityUomId: 'g' });
    expect(matches(over500g, weighed(0.6))).toBe(true);
    expect(matches(over500g, weighed(0.5))).toBe(false);
  });

  it("doesn't match when the base unit doesn't convert to the minimum's", () => {
    expect(matches(condition(1, { minQuantity: 1, minQuantityUomId: 'kg' }), counted(5))).toBe(false);
  });
});

describe('selectCondition', () => {
  it('is null when nothing matches', () => {
    expect(selectCondition([condition(1, { productId: 9 })], weighed(1))).toBeNull();
    expect(selectCondition([], weighed(1))).toBeNull();
  });

  it('picks the highest priority: quantity tiers', () => {
    // 5% over 10 kg, 15% over 20 kg: the higher tier has the higher priority.
    const tiers = [
      condition(1, { priority: 10, discountPercent: 5, uomKind: 'weight', minQuantity: 10, minQuantityUomId: 'kg' }),
      condition(2, { priority: 20, discountPercent: 15, uomKind: 'weight', minQuantity: 20, minQuantityUomId: 'kg' }),
      condition(3, { priority: 10, discountPercent: 3, uomKind: 'count', minQuantity: 10, minQuantityUomId: 'pc' }),
    ];
    expect(selectCondition(tiers, weighed(12))?.id).toBe(1);
    expect(selectCondition(tiers, weighed(25))?.id).toBe(2);
    expect(selectCondition(tiers, weighed(5))).toBeNull();
    expect(selectCondition(tiers, counted(11))?.id).toBe(3);
  });

  it('breaks ties by specificity, then discount, then the lowest id', () => {
    expect(selectCondition([condition(1, { specificity: 1 }), condition(2, { specificity: 2 })], weighed(1))?.id).toBe(2);
    expect(selectCondition([condition(1, { discountPercent: 5 }), condition(2, { discountPercent: 8 })], weighed(1))?.id).toBe(2);
    expect(selectCondition([condition(2), condition(1)], weighed(1))?.id).toBe(1);
  });

  it('lets priority beat a bigger discount', () => {
    const conditions = [condition(1, { priority: 1, discountPercent: 15 }), condition(2, { priority: 2, discountPercent: 5 })];
    expect(selectCondition(conditions, counted(11))?.id).toBe(2);
  });
});

describe('coreSpecificity', () => {
  it('counts the dimensions set, the dates as one', () => {
    const none = { validFrom: null, validTo: null, customerId: null, productId: null, uomKind: null, minQuantity: null };
    expect(coreSpecificity(none)).toBe(0);
    expect(coreSpecificity({ ...none, validFrom: new Date(), validTo: new Date(), customerId: 2 })).toBe(2);
    expect(coreSpecificity({ ...none, uomKind: 'count', minQuantity: 10 })).toBe(2);
  });
});
