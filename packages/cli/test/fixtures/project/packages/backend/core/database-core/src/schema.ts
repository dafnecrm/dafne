import { defineRelations } from 'drizzle-orm';
import { mergeRelations, type DatabaseOf, type TransactionOf } from '@dafne/backend-database';
// auth.ts re-exports the users' table of the auth schema (@dafne/backend-database-auth).
import * as auth from './auth.js';
import * as customers from './tables/customers.js';

const { authRelations, ...authTables } = auth;
const { customerRelations, ...customerTables } = customers;

/** The core tables, and the auth ones they point to. */
export const schema = { ...authTables, ...customerTables };

/** The relation parts of the core tables: a scenario's schema package merges them with its own. */
export const coreRelationParts = [authRelations, customerRelations] as const;

// Tables plus the relations defined next to them.
export const relations = mergeRelations(defineRelations(schema), ...coreRelationParts);

export type Database = DatabaseOf<typeof relations>;
export type Transaction = TransactionOf<typeof relations>;
export type Executor = Database | Transaction;
