import type { ActivityType } from '../core/activities.ts';
import type { SalesOrderStatus, SalesOrderTypeSummary } from './sales-orders.ts';

/*
 * GET /dashboard: the home page's figures and short lists, read in one
 * request. Not a CRUD resource: no query, no body. Amounts are the sum of
 * the items' prices (each item's price is already product price × quantity).
 */

/** How many rows the dashboard's short lists hold. */
export const DASHBOARD_LIST_SIZE = 5;

/** Days ahead a sent quotation counts as expiring soon. */
export const DASHBOARD_EXPIRING_DAYS = 7;

/** Days back the quotation win rate looks at. */
export const DASHBOARD_WIN_RATE_DAYS = 90;

/** A number of documents and the sum of their items. */
export interface DashboardTotal {
  count: number;
  amount: number;
}

/** A customer, as the dashboard's lists name it. */
export interface DashboardCustomer {
  id: number;
  name: string;
}

/** A sent invoice past its due date. */
export interface DashboardInvoice {
  id: number;
  customer: DashboardCustomer;
  dueAt: Date;
  amount: number;
}

/** A sent quotation whose validity ends soon. */
export interface DashboardQuotation {
  id: number;
  customer: DashboardCustomer;
  validUntil: Date;
  amount: number;
}

/** An open activity, the soonest due first. */
export interface DashboardActivity {
  id: number;
  name: string;
  type: ActivityType;
  /** Null when it has no due date (listed after those that have one). */
  dueDate: Date | null;
}

/** An open or completed sales order with items no invoice holds yet. */
export interface DashboardSalesOrder {
  id: number;
  status: SalesOrderStatus;
  customer: DashboardCustomer;
  type: SalesOrderTypeSummary;
  /** The sum of its items not yet invoiced. */
  amountToInvoice: number;
}

/** Response of GET /dashboard. */
export interface DashboardSummary {
  /** Sent invoices (not yet paid), and those of them past their due date. */
  receivables: DashboardTotal & { overdue: DashboardTotal };
  /** Sent or paid invoices created this month and the month before. */
  invoiced: { thisMonth: DashboardTotal; lastMonth: DashboardTotal };
  /** Sent quotations still valid. */
  pipeline: DashboardTotal;
  /**
   * Quotations closed in the last DASHBOARD_WIN_RATE_DAYS days: accepted,
   * rejected, or expired (by their validity date). `rate` is accepted over
   * all of them, from 0 to 1; null when none closed.
   */
  winRate: { accepted: number; rejected: number; expired: number; rate: number | null };
  /** Open sales orders. */
  openSalesOrders: DashboardTotal;
  /** Open activities due today, and those past their due date. */
  activities: { dueToday: number; overdue: number };
  /** The DASHBOARD_LIST_SIZE most overdue invoices, the oldest due first. */
  overdueInvoices: DashboardInvoice[];
  /** Sent quotations valid for at most DASHBOARD_EXPIRING_DAYS more days, the soonest first. */
  expiringQuotations: DashboardQuotation[];
  /** Open activities, the soonest due first. */
  openActivities: DashboardActivity[];
  /** Sales orders with items still to invoice, the oldest first. */
  salesOrdersToInvoice: DashboardSalesOrder[];
}
