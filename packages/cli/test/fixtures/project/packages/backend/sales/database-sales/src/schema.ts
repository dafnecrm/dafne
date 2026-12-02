import { defineRelations } from 'drizzle-orm';
import { mergeRelations, type DatabaseOf, type TransactionOf } from '@dafne/backend-database';
import { coreRelationParts, schema as coreSchema } from '@dafne/backend-database-core';

/** The sales tables, and the core and auth ones they point to. */
export const schema = {
  ...coreSchema,
};

// Tables plus the relations defined next to them, core's included.
export const relations = mergeRelations(defineRelations(schema), ...coreRelationParts);

export type Database = DatabaseOf<typeof relations>;
export type Transaction = TransactionOf<typeof relations>;
export type Executor = Database | Transaction;
