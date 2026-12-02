import type { ChangelogOptions } from '@dafne/backend-changelog';
import type { PaymentTermDetail } from '@dafne/contracts';

/** The resource's name in the change log (and in CrudHooks). */
export const PAYMENT_TERMS_RESOURCE = 'payment-terms';

/**
 * What the change log keeps of a payment term: the fields whose changes are
 * logged (`map` logs a field otherwise than as it is, e.g. a list sorted).
 */
export const PAYMENT_TERM_CHANGELOG: ChangelogOptions<PaymentTermDetail> = {
  fields: ['id', 'description', 'days', 'active', 'translations'],
  map: {
    // By language, so the order they come in doesn't count as a change.
    translations: (translations) =>
      Object.fromEntries(translations.map(({ language, description }) => [language, description])),
  },
};
