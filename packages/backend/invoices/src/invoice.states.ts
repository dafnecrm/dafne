import type { StatesConfig } from '@dafne/backend-fsm';
import type { InvoiceStatus } from '@dafne/contracts';

/** The invoices' state machine, to inject with @InjectStateMachine. */
export const INVOICE_STATE_MACHINE = 'invoice';

/**
 * The statuses an invoice can move to from each status, with the guards
 * and hooks of each passage (`{ guards: [...], pre: [...], post: [...] }`).
 * A status missing here is final. InvoiceTransition writes the change.
 */
export const INVOICE_STATES: StatesConfig<InvoiceStatus, number> = {
  draft: {
    sent: {},
  },
  sent: {
    paid: {},
    cancelled: {}
  },
};
