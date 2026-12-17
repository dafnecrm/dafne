import { integer, PgDialect, pgSchema, varchar } from 'drizzle-orm/pg-core';
import { visibleActivity, visibleCustomer, visibleViaCustomer } from './scope.js';
import { activity } from './tables/activities.js';

// A scenario's record of a customer (e.g. sales.quotation): only the columns the scope reads.
const quotation = pgSchema('sales').table('quotation', {
  customerId: integer('customer_id').notNull(),
  createdById: varchar('created_by_id', { length: 36 }),
});

const toSql = (condition: Parameters<PgDialect['sqlToQuery']>[0]) =>
  new PgDialect().sqlToQuery(condition);

describe('data scope', () => {
  it('sees the customers you created or are the sales rep of', () => {
    const { sql, params } = toSql(visibleCustomer('u1'));
    expect(sql).toBe('(("core"."customer"."created_by_id" = $1) or ("core"."customer"."assigned_to_id" = $2))');
    expect(params).toEqual(['u1', 'u1']);
  });

  it("sees the records you created or of the customers you see", () => {
    const { sql } = toSql(visibleViaCustomer('u1', quotation));
    expect(sql).toContain('"sales"."quotation"."created_by_id" = $1');
    expect(sql).toContain(
      '"sales"."quotation"."customer_id" in (select "core"."customer"."id" from "core"."customer" where (("core"."customer"."created_by_id" = $2) or ("core"."customer"."assigned_to_id" = $3)))',
    );
  });

  it('sees the activities you created or are assigned', () => {
    const { sql } = toSql(visibleActivity('u1', activity));
    expect(sql).toBe('(("core"."activity"."created_by_id" = $1) or ("core"."activity"."assigned_to_id" = $2))');
  });
});
