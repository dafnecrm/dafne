/*
 * The core schema: the data every scenario shares (customers, products,
 * units, countries, payment terms, sales order types, document templates,
 * activities, the assistant's settings). Written only by the core feature
 * libs; the scenarios' tables point to them.
 */
export * from './schema.js';
export * from './labels.js';
export * from './scope.js';
export { coreSchema } from './tables/core.js';
export { customer, customerAddress } from './tables/customers.js';
export { product, productUom, productTranslation } from './tables/products.js';
export { uom, uomTranslation } from './tables/uoms.js';
export { uomConversion } from './tables/uom-conversions.js';
export { country } from './tables/countries.js';
export { paymentTerm, paymentTermTranslation } from './tables/payment-terms.js';
export { salesOrderType, salesOrderTypeTranslation } from './tables/sales-order-types.js';
export { documentTemplate } from './tables/document-templates.js';
export { activity } from './tables/activities.js';
// The helpers of translated labels, for the libs that import their tables from here.
export {
  collated,
  isDefaultLanguage,
  localized,
  matchesInAnyLanguage,
  translatedText,
  translationJoin,
  type Translations,
} from '@dafne/backend-database';
