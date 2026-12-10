import type { Database } from '@dafne/backend-database-sales';
import type { Actor } from '@dafne/backend-crud';
import type { PriceConditionsService } from '@dafne/backend-pricing';
import { salesPriceConditionBodySchema, type SalesPriceConditionBodyInput } from '@dafne/contracts';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { SalesPriceConditionsService } from './sales-price-conditions.service.js';

const actor = { id: 'u1' } as Actor;
const body = (input: Partial<SalesPriceConditionBodyInput> = {}) =>
  salesPriceConditionBodySchema.parse({ name: 'Type 1', priority: 1, discountPercent: 10, ...input });

describe('SalesPriceConditionsService', () => {
  // select().from().where() for the sales row; insert().values(); update().set().where().
  const where = vi.fn();
  const values = vi.fn();
  const updateWhere = vi.fn();
  const set = vi.fn();
  const findFirst = vi.fn();
  const tx = {
    query: { salesPriceCondition: { findFirst } },
    select: vi.fn(() => ({ from: () => ({ where }) })),
    insert: vi.fn(() => ({ values })),
    update: vi.fn(() => ({ set })),
  };
  const db = { ...tx, transaction: vi.fn((run: (t: typeof tx) => unknown) => run(tx)) };
  const conditions = { get: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() };
  let service: SalesPriceConditionsService;

  beforeEach(() => {
    vi.clearAllMocks();
    set.mockReturnValue({ where: updateWhere });
    service = new SalesPriceConditionsService(
      db as unknown as Database,
      conditions as unknown as PriceConditionsService,
    );
  });

  it('creates the core condition and its sales row in one transaction', async () => {
    conditions.create.mockResolvedValue({ id: 7, name: 'Type 1' });
    conditions.get.mockResolvedValue({ id: 7, name: 'Type 1' });
    findFirst.mockResolvedValue({ salesOrderTypeId: 'T1', salesOrderType: { id: 'T1', description: 'Type 1' } });
    values.mockResolvedValue(undefined);
    const created = await service.create(body({ salesOrderTypeId: 'T1' }), actor);
    expect(db.transaction).toHaveBeenCalledTimes(1);
    const [coreBody, , options] = conditions.create.mock.calls[0];
    expect(coreBody).not.toHaveProperty('salesOrderTypeId');
    expect(options).toEqual({ tx });
    expect(values).toHaveBeenCalledWith({ conditionId: 7, salesOrderTypeId: 'T1' });
    expect(created).toEqual({
      id: 7,
      name: 'Type 1',
      salesOrderTypeId: 'T1',
      salesOrderType: { id: 'T1', description: 'Type 1' },
    });
  });

  it('turns an unknown sales order type into a 400', async () => {
    conditions.create.mockResolvedValue({ id: 7 });
    values.mockReset();
    values.mockRejectedValue(
      Object.assign(new Error('fk'), { code: '23503', constraint: 'sales_price_condition_type_fkey' }),
    );
    await expect(service.create(body({ salesOrderTypeId: 'XX' }), actor)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('updates both rows, and 404s for a condition that is not a sales one', async () => {
    where.mockResolvedValueOnce([{ salesOrderTypeId: null }]);
    conditions.update.mockResolvedValue({ id: 7 });
    conditions.get.mockResolvedValue({ id: 7 });
    findFirst.mockResolvedValue({ salesOrderTypeId: 'T2', salesOrderType: null });
    await expect(service.update(7, body({ salesOrderTypeId: 'T2' }), actor)).resolves.toEqual({
      id: 7,
      salesOrderTypeId: 'T2',
      salesOrderType: null,
    });
    expect(set).toHaveBeenCalledWith({ salesOrderTypeId: 'T2' });

    where.mockResolvedValueOnce([]);
    await expect(service.update(8, body(), actor)).rejects.toBeInstanceOf(NotFoundException);
    expect(conditions.update).toHaveBeenCalledTimes(1);
  });

  it('gets the core condition with its type', async () => {
    findFirst.mockResolvedValue({ salesOrderTypeId: 'T1', salesOrderType: { id: 'T1', description: 'Type 1' } });
    conditions.get.mockResolvedValue({ id: 7 });
    await expect(service.get(7)).resolves.toEqual({
      id: 7,
      salesOrderTypeId: 'T1',
      salesOrderType: { id: 'T1', description: 'Type 1' },
    });
  });

  it('404s for a condition without a sales row', async () => {
    findFirst.mockResolvedValue(undefined);
    await expect(service.get(7)).rejects.toBeInstanceOf(NotFoundException);
    expect(conditions.get).not.toHaveBeenCalled();
  });

  it('deletes through the core service, in a transaction', async () => {
    where.mockResolvedValueOnce([{ salesOrderTypeId: 'T1' }]);
    await service.delete(7, actor);
    expect(conditions.delete).toHaveBeenCalledWith(7, actor, { tx });
  });
});
