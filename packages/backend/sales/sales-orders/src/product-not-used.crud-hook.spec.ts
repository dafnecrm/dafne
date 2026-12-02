import type { CrudHookContext } from '@dafne/backend-crud';
import { ProductNotUsedHook } from './product-not-used.crud-hook.js';

describe('ProductNotUsedHook', () => {
  const findFirst = vi.fn();
  const context = (id: number) =>
    ({
      resource: 'products',
      operation: 'delete',
      id,
      tx: { query: { salesOrderItem: { findFirst } } },
    }) as unknown as CrudHookContext<number>;

  beforeEach(() => vi.resetAllMocks());

  it('stops deleting a product used in a sales order item', async () => {
    findFirst.mockResolvedValue({ productId: 1 });

    await expect(new ProductNotUsedHook().run(context(1))).resolves.toBe('products.used');
    expect(findFirst).toHaveBeenCalledWith({ columns: { productId: true }, where: { productId: 1 } });
  });

  it('lets a product no sales order item uses be deleted', async () => {
    findFirst.mockResolvedValue(undefined);

    await expect(new ProductNotUsedHook().run(context(2))).resolves.toBeUndefined();
    expect(findFirst).toHaveBeenCalledWith({ columns: { productId: true }, where: { productId: 2 } });
  });
});
