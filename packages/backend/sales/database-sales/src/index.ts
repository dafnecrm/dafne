/*
 * The sales schema: sales order types, quotations, sales orders, invoices.
 * Re-exports the core schema package (its tables, labels and data scope),
 * so the sales libs import from here only; `schema`, `relations` and `Database` are the
 * sales ones, which hold the core and auth tables too.
 */
export * from '@dafne/backend-database-core';
export { schema, relations, type Database, type Transaction, type Executor } from './schema.js';
export * from './labels.js';
export { salesSchema } from './tables/sales.js';
export { salesOrderType, salesOrderTypeTranslation } from './tables/sales-order-types.js';
