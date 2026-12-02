import { and, eq, or, sql, type SQL } from 'drizzle-orm';
import type { Database } from './schema.js';
import type { PgColumn } from 'drizzle-orm/pg-core';
import { customer } from './tables/customers.js';

/*
 * The data scope of users who see only their own sales records
 * (OWN_DATA_ROLES in @dafne/contracts, ownDataUserId() in
 * @dafne/backend-session): docs/architecture.md, "Data scope". Each helper
 * takes the table (the one a select names, or the one a relational query's
 * `RAW: (t) => …` hands over, aliased) and the user's id.
 */

/** A customer the user created or is the sales rep of. */
export function visibleCustomer(
  me: string,
  t: { createdById: PgColumn; salesRepId: PgColumn } = customer,
): SQL {
  return or(eq(t.createdById, me), eq(t.salesRepId, me)) as SQL;
}

/**
 * A record of a customer (quotation, sales order, invoice): one the user
 * created, or of a customer they see.
 */
export function visibleViaCustomer(
  me: string,
  t: { createdById: PgColumn; customerId: PgColumn },
): SQL {
  return or(
    eq(t.createdById, me),
    sql`${t.customerId} in (select ${customer.id} from ${customer} where ${visibleCustomer(me)})`,
  ) as SQL;
}

/** An activity the user created or is assigned to. */
export function visibleActivity(
  me: string,
  t: { createdById: PgColumn; assignedToId: PgColumn },
): SQL {
  return or(eq(t.createdById, me), eq(t.assignedToId, me)) as SQL;
}

/**
 * Whether the user `me` sees the customer `customerId`: a quotation, order
 * or invoice they save must be for one of them.
 */
export async function seesCustomer(
  db: Pick<Database, 'select'>,
  me: string,
  customerId: number,
): Promise<boolean> {
  const [found] = await db
    .select({ id: customer.id })
    .from(customer)
    .where(and(eq(customer.id, customerId), visibleCustomer(me)));
  return Boolean(found);
}
