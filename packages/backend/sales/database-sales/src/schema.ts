import { defineRelations } from 'drizzle-orm';
import { mergeRelations, type DatabaseOf, type TransactionOf } from '@dafne/backend-database';
import { coreRelationParts, schema as coreSchema } from '@dafne/backend-database-core';
import * as salesOrderTypes from './tables/sales-order-types.js';
import * as salesOrders from './tables/sales-orders.js';
import * as quotations from './tables/quotations.js';
import * as invoices from './tables/invoices.js';

const { salesOrderTypeRelations, ...salesOrderTypeTables } = salesOrderTypes;
const { salesOrderRelations, salesOrderItemRelations, ...salesOrderTables } = salesOrders;
const { quotationRelations, quotationItemRelations, ...quotationTables } = quotations;
const { invoiceRelations, ...invoiceTables } = invoices;

/** The sales tables, and the core and auth ones they point to. */
export const schema = {
  ...coreSchema,
  ...salesOrderTypeTables,
  ...salesOrderTables,
  ...quotationTables,
  ...invoiceTables,
};

// Tables plus the relations defined next to them, core's included.
export const relations = mergeRelations(
  defineRelations(schema),
  ...coreRelationParts,
  salesOrderTypeRelations,
  salesOrderRelations,
  salesOrderItemRelations,
  quotationRelations,
  quotationItemRelations,
  invoiceRelations,
);

/** The sales app's database: the sales, core and auth tables. */
export type Database = DatabaseOf<typeof relations>;
/** A transaction of Database (a CRUD write's, a state transition's). */
export type Transaction = TransactionOf<typeof relations>;
/** What a service reads with: the database, or a transaction. */
export type Executor = Database | Transaction;
