import { getDrizzleToken } from '@nestjs/drizzle';
import { Test } from '@nestjs/testing';
import { PgDialect } from 'drizzle-orm/pg-core';
import { withUser } from '@dafne/backend-session';
import { DashboardService } from './dashboard.service.js';

/**
 * A stand-in for db.select()…: every builder method returns the chain, and
 * awaiting it gives `rows`. One per select() call, in call order.
 */
const chain = (rows: unknown[]) => {
  const query: Record<string, unknown> = {};
  for (const method of ['from', 'innerJoin', 'leftJoin', 'where', 'groupBy', 'orderBy', 'limit']) {
    query[method] = vi.fn(() => query);
  }
  query.then = (resolve: (value: unknown[]) => unknown) => resolve(rows);
  return query;
};

describe('DashboardService', () => {
  const db = { select: vi.fn() };
  let service: DashboardService;

  /** Rows of each select(), in the order summary() calls them. */
  const answer = (results: unknown[][]) => {
    for (const rows of results) {
      db.select.mockReturnValueOnce(chain(rows));
    }
  };

  const total = (count: number, amount: number) => [{ count, amount }];
  const invoice = { id: 7, customer: { id: 1, name: 'Acme' }, dueAt: new Date('2026-11-01'), amount: 120 };
  const quotation = { id: 3, customer: { id: 1, name: 'Acme' }, validUntil: new Date('2026-12-04'), amount: 80 };
  const activity = { id: 2, name: 'Call Acme', type: 'call', dueDate: null };
  const order = {
    id: 9,
    status: 'open',
    customer: { id: 1, name: 'Acme' },
    type: { id: 'STD', description: 'Standard' },
    amountToInvoice: 50,
  };

  beforeEach(async () => {
    vi.resetAllMocks();
    const module = await Test.createTestingModule({
      providers: [DashboardService, { provide: getDrizzleToken(), useValue: db }],
    }).compile();
    service = module.get(DashboardService);
  });

  it('puts every figure and list in its place', async () => {
    answer([
      total(4, 1000), // receivables
      total(1, 120), // overdue
      total(2, 300), // invoiced this month
      total(5, 900), // invoiced last month
      total(3, 450), // pipeline
      [{ accepted: 3, rejected: 1, expired: 0 }],
      total(6, 2000), // open sales orders
      [{ dueToday: 2, overdue: 1 }],
      [invoice],
      [quotation],
      [activity],
      [], // the subquery of salesOrdersToInvoice, never awaited
      [order],
    ]);

    await expect(service.summary()).resolves.toEqual({
      receivables: { count: 4, amount: 1000, overdue: { count: 1, amount: 120 } },
      invoiced: { thisMonth: { count: 2, amount: 300 }, lastMonth: { count: 5, amount: 900 } },
      pipeline: { count: 3, amount: 450 },
      winRate: { accepted: 3, rejected: 1, expired: 0, rate: 0.75 },
      openSalesOrders: { count: 6, amount: 2000 },
      activities: { dueToday: 2, overdue: 1 },
      overdueInvoices: [invoice],
      expiringQuotations: [quotation],
      openActivities: [activity],
      salesOrdersToInvoice: [order],
    });
  });

  it('has no win rate when no quotation closed, and zeros without rows', async () => {
    answer([[], [], [], [], [], [{ accepted: 0, rejected: 0, expired: 0 }], [], [], [], [], [], [], []]);

    const summary = await service.summary();

    expect(summary.winRate).toEqual({ accepted: 0, rejected: 0, expired: 0, rate: null });
    expect(summary.receivables).toEqual({ count: 0, amount: 0, overdue: { count: 0, amount: 0 } });
    expect(summary.activities).toEqual({ dueToday: 0, overdue: 0 });
  });

  it("counts only a sales rep's own records", async () => {
    // 12 figures, plus the invoiced items' subquery of the last one (correlated to its scoped order).
    const chains = Array.from({ length: 13 }, () => chain([]));
    for (const query of chains) {
      db.select.mockReturnValueOnce(query);
    }

    await withUser({ id: 'rep1', role: 'salesrep' }, () => service.summary());

    // Every query's where names the rep: the scope of its table.
    for (const query of chains.filter((_, index) => index !== 11)) {
      const where = (query.where as ReturnType<typeof vi.fn>).mock.calls.at(-1)?.[0];
      expect(new PgDialect().sqlToQuery(where).params).toContain('rep1');
    }
  });
});
