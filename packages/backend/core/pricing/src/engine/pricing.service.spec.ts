import type { UomConversionsService } from '@dafne/backend-uom';
import type { Database } from '@dafne/backend-database-core';
import type { PricingDimension } from './dimension.js';
import { PricingDimensionsRegistry, PricingService } from './pricing.service.js';

/** A row of core.price_condition as the candidates' query reads it. */
const row = (id: number, fields: Record<string, unknown> = {}) => ({
  id,
  priority: 0,
  discountPercent: 10,
  validFrom: null,
  validTo: null,
  customerId: null,
  productId: null,
  uomKind: null,
  minQuantity: null,
  minQuantityUomId: null,
  ...fields,
});

describe('PricingService', () => {
  // Two selects: the candidates, then a base unit's kind.
  const where = vi.fn();
  const db = { select: vi.fn(() => ({ from: () => ({ where }) })) };
  const factorsFrom = vi.fn();
  let registry: PricingDimensionsRegistry;
  let service: PricingService;

  beforeEach(() => {
    vi.resetAllMocks();
    db.select.mockImplementation(() => ({ from: () => ({ where }) }));
    factorsFrom.mockResolvedValue(new Map([['g', 0.001]]));
    registry = new PricingDimensionsRegistry();
    service = new PricingService(
      db as unknown as Database,
      registry,
      { factorsFrom } as unknown as UomConversionsService,
    );
  });

  it('prices nothing when no condition applies', async () => {
    where.mockResolvedValueOnce([]);
    const pricer = await service.pricer({ customerId: 1 });
    await expect(pricer({ productId: 1, baseUomId: 'kg', baseQuantity: 5 })).resolves.toBeNull();
    expect(factorsFrom).not.toHaveBeenCalled();
  });

  it("gives each item the discount of the condition it picks", async () => {
    where
      .mockResolvedValueOnce([
        row(1, { priority: 1, discountPercent: 20, customerId: 1 }),
        row(2, { priority: 5, discountPercent: 5, uomKind: 'weight', minQuantity: 10, minQuantityUomId: 'kg' }),
      ])
      .mockResolvedValueOnce([{ kind: 'weight' }]);
    const pricer = await service.pricer({ customerId: 1 });
    await expect(pricer({ productId: 1, baseUomId: 'kg', baseQuantity: 12 })).resolves.toEqual({
      conditionId: 2,
      discountPercent: 5,
    });
    await expect(pricer({ productId: 1, baseUomId: 'kg', baseQuantity: 3 })).resolves.toEqual({
      conditionId: 1,
      discountPercent: 20,
    });
    // The base unit is read once for both items.
    expect(factorsFrom).toHaveBeenCalledTimes(1);
  });

  it('lets the dimensions drop candidates and add specificity', async () => {
    const evaluate = vi.fn<PricingDimension['evaluate']>().mockResolvedValue(
      new Map([
        [1, { matches: false, specificity: 1 }],
        [3, { matches: true, specificity: 1 }],
      ]),
    );
    registry.add({ evaluate });
    where.mockResolvedValueOnce([row(1), row(2), row(3)]);
    const candidates = await service.candidates({ customerId: 2, attributes: { salesOrderTypeId: 'A' } });
    expect(evaluate).toHaveBeenCalledWith([1, 2, 3], { salesOrderTypeId: 'A' }, db);
    expect(candidates.map(({ id, specificity }) => ({ id, specificity }))).toEqual([
      { id: 2, specificity: 0 },
      { id: 3, specificity: 1 },
    ]);
  });
});
