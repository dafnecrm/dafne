import type { CrudHook, CrudHookContext, CrudHookResult } from '@dafne/backend-crud';
import type { Transaction } from '@dafne/backend-database-sales';
import { msg } from '@dafne/contracts';
import { Injectable } from '@nestjs/common';

/**
 * A product in a sales order's items can't be deleted: a pre hook of the
 * `products` resource (core), added by this lib (CrudHooksModule.forFeature
 * in SalesOrdersModule), since only sales knows its orders.
 */
@Injectable()
export class ProductNotUsedHook implements CrudHook<number> {
  async run(context: CrudHookContext<number>): Promise<CrudHookResult> {
    // The write's transaction, with the sales tables' relational queries.
    const tx = context.tx as Transaction;
    const item = await tx.query.salesOrderItem.findFirst({
      columns: { productId: true },
      where: { productId: context.id },
    });
    if (item) {
      return msg('products.used');
    }
  }
}
