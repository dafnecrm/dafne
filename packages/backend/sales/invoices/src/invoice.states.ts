import type { StatesConfig } from '@dafne/backend-fsm';
import type { InvoiceStatus } from '@dafne/contracts';
import { SendInvoicePdfToCustomer } from './invoice.hooks.js';

// In invoice.transition.ts: InvoicesService imports it, and this file
// imports the hooks (→ the document → InvoicesService), a cycle.
export { INVOICE_STATE_MACHINE } from './invoice.transition.js';

/**
 * The statuses an invoice can move to from each status, with the guards
 * and hooks of each passage (`{ guards: [...], pre: [...], post: [...] }`).
 * A status missing here is final. InvoiceTransition writes the change.
 */
export const INVOICE_STATES: StatesConfig<InvoiceStatus, number> = {
  draft: {
    sent: {
      post: [SendInvoicePdfToCustomer]
    },
  },
  sent: {
    paid: {},
    cancelled: {}
  },
};
