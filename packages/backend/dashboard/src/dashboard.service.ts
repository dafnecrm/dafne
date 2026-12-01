import { currentLocale } from '@dafne/backend-common';
import {
  salesOrderTypeDescription,
  schema,
  visibleActivity,
  visibleViaCustomer,
  type Database,
} from '@dafne/backend-database';
import { ownDataUserId } from '@dafne/backend-session';
import { InjectDrizzle } from '@nestjs/drizzle';
import { Injectable } from '@nestjs/common';
import { and, asc, countDistinct, eq, gte, inArray, isNull, lt, ne, sql, type AnyColumn, type SQL } from 'drizzle-orm';
import {
  DASHBOARD_EXPIRING_DAYS,
  DASHBOARD_LIST_SIZE,
  DASHBOARD_WIN_RATE_DAYS,
  type DashboardActivity,
  type DashboardInvoice,
  type DashboardQuotation,
  type DashboardSalesOrder,
  type DashboardSummary,
  type DashboardTotal,
} from '@dafne/contracts';

const {
  activity,
  customer,
  invoice,
  invoiceItem,
  quotation,
  quotationItem,
  salesOrder,
  salesOrderItem,
  salesOrderType,
} = schema;

/*
 * Days are the database's: `current_date` and `now()`, so every figure
 * uses the same "today".
 */
const today = sql`current_date`;
const daysFromToday = (days: number) => sql`current_date + ${days}::integer`;
const monthStart = sql`date_trunc('month', now())`;
const lastMonthStart = sql`date_trunc('month', now()) - interval '1 month'`;

/**
 * What the current user may see of a table (everything, unless they see
 * only their own records: docs/architecture.md, "Data scope"), so their
 * figures are their own.
 */
const ownInvoices = () => scopeVia(invoice);
const ownQuotations = () => scopeVia(quotation);
const ownSalesOrders = () => scopeVia(salesOrder);
function scopeVia(table: typeof invoice | typeof quotation | typeof salesOrder) {
  const me = ownDataUserId();
  return me ? visibleViaCustomer(me, table) : undefined;
}
const ownActivities = () => {
  const me = ownDataUserId();
  return me ? visibleActivity(me, activity) : undefined;
};

/** A sum of prices: 0 for no rows (sum is null then), as a number (Postgres numeric is a string). */
const sumOf = (price: AnyColumn) =>
  sql<number>`coalesce(sum(${price}), 0)`.mapWith(Number);

/**
 * Reads the home page's figures (GET /dashboard). Deleted rows never count,
 * and a user who sees only their own records gets only their own figures.
 */
@Injectable()
export class DashboardService {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async summary(): Promise<DashboardSummary> {
    const [
      receivables,
      overdue,
      thisMonth,
      lastMonth,
      pipeline,
      winRate,
      openSalesOrders,
      activities,
      overdueInvoices,
      expiringQuotations,
      openActivities,
      salesOrdersToInvoice,
    ] = await Promise.all([
      this.invoiceTotal(eq(invoice.status, 'sent')),
      this.invoiceTotal(and(eq(invoice.status, 'sent'), lt(invoice.dueAt, today))),
      this.invoiceTotal(and(inArray(invoice.status, ['sent', 'paid']), gte(invoice.createdAt, monthStart))),
      this.invoiceTotal(
        and(
          inArray(invoice.status, ['sent', 'paid']),
          gte(invoice.createdAt, lastMonthStart),
          lt(invoice.createdAt, monthStart),
        ),
      ),
      this.pipeline(),
      this.winRate(),
      this.openSalesOrders(),
      this.activityCounts(),
      this.overdueInvoices(),
      this.expiringQuotations(),
      this.openActivities(),
      this.salesOrdersToInvoice(),
    ]);
    return {
      receivables: { ...receivables, overdue },
      invoiced: { thisMonth, lastMonth },
      pipeline,
      winRate,
      openSalesOrders,
      activities,
      overdueInvoices,
      expiringQuotations,
      openActivities,
      salesOrdersToInvoice,
    };
  }

  /** How many invoices match `where`, and the sum of their items. */
  private async invoiceTotal(where: SQL | undefined): Promise<DashboardTotal> {
    const [row] = await this.db
      .select({ count: countDistinct(invoice.id), amount: sumOf(invoiceItem.price) })
      .from(invoice)
      .leftJoin(invoiceItem, eq(invoiceItem.invoiceId, invoice.id))
      .where(and(isNull(invoice.deletedAt), ownInvoices(), where));
    return row ?? { count: 0, amount: 0 };
  }

  /** Sent quotations still valid, and the sum of their items. */
  private async pipeline(): Promise<DashboardTotal> {
    const [row] = await this.db
      .select({ count: countDistinct(quotation.id), amount: sumOf(quotationItem.price) })
      .from(quotation)
      .leftJoin(quotationItem, eq(quotationItem.quotationId, quotation.id))
      .where(and(isNull(quotation.deletedAt), ownQuotations(), eq(quotation.status, 'sent'), gte(quotation.validUntil, today)));
    return row ?? { count: 0, amount: 0 };
  }

  /** Quotations closed in the last DASHBOARD_WIN_RATE_DAYS days, by outcome. */
  private async winRate(): Promise<DashboardSummary['winRate']> {
    const since = daysFromToday(-DASHBOARD_WIN_RATE_DAYS);
    const [row] = await this.db
      .select({
        accepted: sql<number>`count(*) filter (where ${quotation.status} = 'accepted' and ${quotation.acceptedAt} >= ${since})`.mapWith(Number),
        rejected: sql<number>`count(*) filter (where ${quotation.status} = 'rejected' and ${quotation.rejectedAt} >= ${since})`.mapWith(Number),
        expired: sql<number>`count(*) filter (where ${quotation.status} = 'expired' and ${quotation.validUntil} >= ${since})`.mapWith(Number),
      })
      .from(quotation)
      .where(and(isNull(quotation.deletedAt), ownQuotations()));
    const { accepted = 0, rejected = 0, expired = 0 } = row ?? {};
    const closed = accepted + rejected + expired;
    return { accepted, rejected, expired, rate: closed > 0 ? accepted / closed : null };
  }

  /** Open sales orders, and the sum of their items. */
  private async openSalesOrders(): Promise<DashboardTotal> {
    const [row] = await this.db
      .select({ count: countDistinct(salesOrder.id), amount: sumOf(salesOrderItem.price) })
      .from(salesOrder)
      .leftJoin(salesOrderItem, eq(salesOrderItem.orderId, salesOrder.id))
      .where(and(isNull(salesOrder.deletedAt), ownSalesOrders(), eq(salesOrder.status, 'open')));
    return row ?? { count: 0, amount: 0 };
  }

  /** Open activities due today, and those due before today. */
  private async activityCounts(): Promise<DashboardSummary['activities']> {
    const [row] = await this.db
      .select({
        dueToday: sql<number>`count(*) filter (where ${activity.dueDate} >= ${today} and ${activity.dueDate} < ${daysFromToday(1)})`.mapWith(Number),
        overdue: sql<number>`count(*) filter (where ${activity.dueDate} < ${today})`.mapWith(Number),
      })
      .from(activity)
      .where(and(isNull(activity.deletedAt), ownActivities(), eq(activity.status, 'open')));
    return row ?? { dueToday: 0, overdue: 0 };
  }

  private overdueInvoices(): Promise<DashboardInvoice[]> {
    return this.db
      .select({
        id: invoice.id,
        customer: { id: customer.id, name: customer.name },
        dueAt: invoice.dueAt,
        amount: sumOf(invoiceItem.price),
      })
      .from(invoice)
      .innerJoin(customer, eq(customer.id, invoice.customerId))
      .leftJoin(invoiceItem, eq(invoiceItem.invoiceId, invoice.id))
      .where(and(isNull(invoice.deletedAt), ownInvoices(), eq(invoice.status, 'sent'), lt(invoice.dueAt, today)))
      .groupBy(invoice.id, customer.id)
      .orderBy(asc(invoice.dueAt), asc(invoice.id))
      .limit(DASHBOARD_LIST_SIZE);
  }

  private expiringQuotations(): Promise<DashboardQuotation[]> {
    return this.db
      .select({
        id: quotation.id,
        customer: { id: customer.id, name: customer.name },
        validUntil: quotation.validUntil,
        amount: sumOf(quotationItem.price),
      })
      .from(quotation)
      .innerJoin(customer, eq(customer.id, quotation.customerId))
      .leftJoin(quotationItem, eq(quotationItem.quotationId, quotation.id))
      .where(
        and(
          isNull(quotation.deletedAt),
          ownQuotations(),
          eq(quotation.status, 'sent'),
          gte(quotation.validUntil, today),
          lt(quotation.validUntil, daysFromToday(DASHBOARD_EXPIRING_DAYS + 1)),
        ),
      )
      .groupBy(quotation.id, customer.id)
      .orderBy(asc(quotation.validUntil), asc(quotation.id))
      .limit(DASHBOARD_LIST_SIZE);
  }

  private openActivities(): Promise<DashboardActivity[]> {
    return this.db
      .select({ id: activity.id, name: activity.name, type: activity.type, dueDate: activity.dueDate })
      .from(activity)
      .where(and(isNull(activity.deletedAt), ownActivities(), eq(activity.status, 'open')))
      .orderBy(sql`${activity.dueDate} asc nulls last`, asc(activity.id))
      .limit(DASHBOARD_LIST_SIZE);
  }

  /**
   * Open or completed orders with items no invoice holds (an item is
   * invoiced when an invoice of the order, not cancelled, has its position:
   * see InvoicesService.invoicedPositions), with the sum of those items.
   */
  private salesOrdersToInvoice(): Promise<DashboardSalesOrder[]> {
    const invoiced = this.db
      .select({ one: sql`1` })
      .from(invoiceItem)
      .innerJoin(invoice, eq(invoice.id, invoiceItem.invoiceId))
      .where(
        and(
          eq(invoice.salesOrderId, salesOrder.id),
          eq(invoiceItem.position, salesOrderItem.position),
          isNull(invoice.deletedAt),
          ne(invoice.status, 'cancelled'),
        ),
      );
    return this.db
      .select({
        id: salesOrder.id,
        status: salesOrder.status,
        customer: { id: customer.id, name: customer.name },
        type: {
          id: salesOrderType.id,
          description: salesOrderTypeDescription(currentLocale())(salesOrderType),
        },
        amountToInvoice: sumOf(salesOrderItem.price),
      })
      .from(salesOrder)
      .innerJoin(customer, eq(customer.id, salesOrder.customerId))
      .innerJoin(salesOrderType, eq(salesOrderType.id, salesOrder.typeId))
      .innerJoin(salesOrderItem, eq(salesOrderItem.orderId, salesOrder.id))
      .where(
        and(
          isNull(salesOrder.deletedAt),
          ownSalesOrders(),
          inArray(salesOrder.status, ['open', 'completed']),
          sql`not exists (${invoiced})`,
        ),
      )
      .groupBy(salesOrder.id, customer.id, salesOrderType.id)
      .orderBy(asc(salesOrder.createdAt), asc(salesOrder.id))
      .limit(DASHBOARD_LIST_SIZE);
  }
}
