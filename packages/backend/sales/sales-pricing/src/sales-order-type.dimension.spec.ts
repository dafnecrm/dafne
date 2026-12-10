import type { AnyExecutor } from '@dafne/backend-database';
import { SalesOrderTypeDimension } from './sales-order-type.dimension.js';

describe('SalesOrderTypeDimension', () => {
  const where = vi.fn();
  const db = { select: () => ({ from: () => ({ where }) }) } as unknown as AnyExecutor;
  const dimension = new SalesOrderTypeDimension();

  beforeEach(() => {
    where.mockResolvedValue([
      { conditionId: 1, salesOrderTypeId: 'T1' },
      { conditionId: 2, salesOrderTypeId: null },
    ]);
  });

  it('keeps the conditions of the document type, or of any type', async () => {
    const verdicts = await dimension.evaluate([1, 2, 3], { salesOrderTypeId: 'T1' }, db);
    expect(verdicts.get(1)).toEqual({ matches: true, specificity: 1 });
    expect(verdicts.get(2)).toEqual({ matches: true, specificity: 0 });
    // No sales row: a core condition, left to the others.
    expect(verdicts.has(3)).toBe(false);
  });

  it('drops the conditions of another type', async () => {
    const verdicts = await dimension.evaluate([1, 2], { salesOrderTypeId: 'T2' }, db);
    expect(verdicts.get(1)?.matches).toBe(false);
    expect(verdicts.get(2)?.matches).toBe(true);
  });

  it('drops every sales condition for a document of another area', async () => {
    const verdicts = await dimension.evaluate([1, 2], {}, db);
    expect([...verdicts.values()].every((verdict) => !verdict.matches)).toBe(true);
  });
});
