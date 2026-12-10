import type { ChangelogOptions } from '@dafne/backend-changelog';
import type { PriceConditionDetail } from '@dafne/contracts';

/** The resource's name in the change log (and in CrudHooks). */
export const PRICE_CONDITIONS_RESOURCE = 'price-conditions';

/**
 * What the change log keeps of a price condition: the fields whose changes are
 * logged (`map` logs a field otherwise than as it is, e.g. a list sorted).
 */
export const PRICE_CONDITION_CHANGELOG: ChangelogOptions<PriceConditionDetail> =
  {
    fields: [
      'name',
      'priority',
      'discountPercent',
      'validFrom',
      'validTo',
      'active',
      'customerId',
      'productId',
      'uomKind',
      'minQuantity',
      'minQuantityUomId',
    ],
  };
