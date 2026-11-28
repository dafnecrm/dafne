import {
  type ChangelogOptions,
  changelogTransitionHook,
} from '@dafne/backend-changelog';
import type { InvoiceDetail } from '@dafne/contracts';

/** The resource's name in the change log (and in CrudHooks). */
export const INVOICES_RESOURCE = 'invoices';

/**
 * What the change log keeps of an invoice: the fields whose changes are
 * logged (`map` logs a field otherwise than as it is, e.g. a list sorted).
 */
export const INVOICE_CHANGELOG: ChangelogOptions<InvoiceDetail> = {
  fields: [],
};

/** Logs the status changes of invoices (a hook of every transition). */
export const InvoiceStatusChangelog =
  changelogTransitionHook(INVOICES_RESOURCE);
