import type { TablesRelationalConfig } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';

/**
 * A database typed by its relations: each schema package exports its own
 * (`Database` of @dafne/backend-database-core, of
 * @dafne/backend-database-sales…), with the relational queries of its
 * tables (`db.query.customer`).
 */
export type DatabaseOf<R extends TablesRelationalConfig> = NodePgDatabase<R>;

/**
 * Any app's database, for the libs that work on every one of them (crud,
 * fsm, changelog, tasks, notifications) and write with the query builder
 * on their own tables. Its relational queries (`db.query.*`) aren't typed:
 * a feature lib types its own with its schema package's `Database`,
 * `Transaction` and `Executor`, which this one is assignable to.
 */
// oxlint-disable-next-line typescript/no-explicit-any -- every app's relations
export type AnyDatabase = NodePgDatabase<any>;

/** A transaction of AnyDatabase. */
export type AnyTransaction = Parameters<Parameters<AnyDatabase['transaction']>[0]>[0];

/** What a lib reads and writes with: the database, or a transaction. */
export type AnyExecutor = AnyDatabase | AnyTransaction;

/** A transaction of DatabaseOf<R>. */
export type TransactionOf<R extends TablesRelationalConfig> = Parameters<
  Parameters<NodePgDatabase<R>['transaction']>[0]
>[0];
