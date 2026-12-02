import type { TransitionContext, TransitionHook, TransitionHookResult } from '@dafne/backend-fsm';
import { msg, type SalesOrderBody, type SalesOrderDetail, type SalesOrderStatus } from '@dafne/contracts';
import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { SALES_ORDER_CHANGELOG } from './sales-order.changelog.js';
import { InvoicesService } from '@dafne/backend-invoices';
import { draftOnlyHook } from './items/document-hooks.js';
import type { Transaction } from '@dafne/backend-database-sales';

type Context = TransitionContext<SalesOrderStatus, number>;

/** Example pre hook: logs the transition before it runs. */
@Injectable()
export class SalesOrderLogPreHook implements TransitionHook<SalesOrderStatus, number> {
  private readonly logger = new Logger(SalesOrderLogPreHook.name);

  run({ id, from, to, user }: Context): TransitionHookResult {
    this.logger.log(`Sales order ${id}: ${from} → ${to} starting (user ${user?.id ?? '-'}) - pre hook`);
  }
}

/** Example post hook: logs the transition once it's done (still in its transaction). */
@Injectable()
export class SalesOrderLogPostHook implements TransitionHook<SalesOrderStatus, number> {
  private readonly logger = new Logger(SalesOrderLogPostHook.name);

  run({ id, from, to }: Context): void {
    this.logger.log(`Sales order ${id}: ${from} → ${to} done - post hook`);
  }
}

/**
 * Pre hook of update: a sales order that isn't a draft may change only its
 * notes. The status isn't compared: the state machine checks its changes.
 */
export const SalesOrderIsDraftHook = draftOnlyHook<SalesOrderBody, SalesOrderDetail>(
  SALES_ORDER_CHANGELOG,
  msg('salesOrders.status.mustBeDraft'),
);

/** Milliseconds in a day: due dates are counted in whole days. */
const DAY = 24 * 60 * 60 * 1000;

/**
 * The due date of an invoice made on `date`: `days` later (the customer's
 * payment term), at midnight UTC, as `due_at` is a date.
 */
export const dueDate = (date: Date, days = 0) =>
  new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) + days * DAY);

/**
 * Post hook of open → completed: creates the sales order's invoice, in the
 * transition's transaction (a failure rolls the completion back). The
 * invoice starts in draft, with the order's customer and items at the
 * order's prices, due after the customer's payment term (today without one).
 */
@Injectable()
export class CreateInvoiceFromSalesOrder implements TransitionHook<SalesOrderStatus, number> {
  constructor(private readonly invoices: InvoicesService) {}

  async run({ id, tx: write, user }: Context): Promise<void> {
    // The transition's transaction, with the sales tables' relational queries.
    const tx = write as Transaction;
    // The invoice's creator: completing an order is a user's act.
    if (!user) {
      throw new Error(`Sales order ${id}: completing it needs a user, the invoice's creator.`);
    }
    const salesOrder = await tx.query.salesOrder.findFirst({
      where: { id, deletedAt: { isNull: true } },
      columns: { customerId: true },
      with: {
        customer: { columns: { paymentTermId: true }, with: { paymentTerm: { columns: { days: true } } } },
        items: { columns: { position: true, productId: true, quantity: true, uomId: true, price: true } },
      },
    });
    if (!salesOrder) {
      throw new NotFoundException(msg('salesOrders.notFound'));
    }
    const items = salesOrder.items.map(({ position, productId, quantity, uomId }) => ({
      position,
      productId,
      quantity,
      uomId,
    }));
    await this.invoices.create(
      {
        customerId: salesOrder.customerId,
        salesOrderId: id,
        dueAt: dueDate(new Date(), salesOrder.customer.paymentTerm?.days),
        paymentTermId: salesOrder.customer.paymentTermId,
        notes: null,
        items,
      },
      user,
      { tx, prices: salesOrder.items },
    );
  }
}
