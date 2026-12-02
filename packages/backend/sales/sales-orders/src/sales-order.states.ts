import type { StatesConfig } from '@dafne/backend-fsm';
import type { SalesOrderStatus } from '@dafne/contracts';
import { SalesOrderCustomerHasBillingAddress, SalesOrderCustomerHasShippingAddress, SalesOrderHasItemsGuard } from './sales-order.guards.js';
import { CreateInvoiceFromSalesOrder, SalesOrderLogPostHook, SalesOrderLogPreHook } from './sales-order.hooks.js';

/** The sales orders' state machine, to inject with @InjectStateMachine. */
export const SALES_ORDER_STATE_MACHINE = 'salesOrder';

/**
 * The statuses a sales order can move to; completed, cancelled and rejected
 * are final. Completing it creates its invoice, in the same transaction.
 */
export const SALES_ORDER_STATES: StatesConfig<SalesOrderStatus, number> = {
  draft: {
    open: {
      guards: [
        SalesOrderHasItemsGuard,
        SalesOrderCustomerHasShippingAddress,
        SalesOrderCustomerHasBillingAddress,
      ],
      pre: [SalesOrderLogPreHook],
      post: [SalesOrderLogPostHook],
    },
  },
  open: {
    draft: {},
    completed: { post: [CreateInvoiceFromSalesOrder] },
    cancelled: {},
    rejected: {},
  },
};
