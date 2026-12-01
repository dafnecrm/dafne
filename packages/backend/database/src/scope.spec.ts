import { PgDialect } from 'drizzle-orm/pg-core';
import { visibleActivity, visibleCustomer, visibleViaCustomer } from './scope.js';
import { activity } from './tables/activities.js';
import { quotation } from './tables/quotations.js';

const toSql = (condition: Parameters<PgDialect['sqlToQuery']>[0]) =>
  new PgDialect().sqlToQuery(condition);

describe('data scope', () => {
  it('sees the customers you created or are the sales rep of', () => {
    const { sql, params } = toSql(visibleCustomer('u1'));
    expect(sql).toBe('(("sales"."customer"."created_by_id" = $1) or ("sales"."customer"."sales_rep_id" = $2))');
    expect(params).toEqual(['u1', 'u1']);
  });

  it("sees the records you created or of the customers you see", () => {
    const { sql } = toSql(visibleViaCustomer('u1', quotation));
    expect(sql).toContain('"sales"."quotation"."created_by_id" = $1');
    expect(sql).toContain(
      '"sales"."quotation"."customer_id" in (select "sales"."customer"."id" from "sales"."customer" where (("sales"."customer"."created_by_id" = $2) or ("sales"."customer"."sales_rep_id" = $3)))',
    );
  });

  it('sees the activities you created or are assigned', () => {
    const { sql } = toSql(visibleActivity('u1', activity));
    expect(sql).toBe('(("sales"."activity"."created_by_id" = $1) or ("sales"."activity"."assigned_to_id" = $2))');
  });
});
