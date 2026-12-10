import Link from "next/link";
import type { ReactNode } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import {
  AlertCircleIcon,
  CalendarCheckIcon,
  FileTextIcon,
  PackageIcon,
  ReceiptIcon,
  TrendingUpIcon,
} from "lucide-react";
import { DASHBOARD_EXPIRING_DAYS, DASHBOARD_WIN_RATE_DAYS } from "@dafne/contracts";
import { backendFetch } from "@dafne/frontend-api/server";
import { Badge } from "@dafne/frontend-ui/components/badge";
import { Button } from "@dafne/frontend-ui/components/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@dafne/frontend-ui/components/card";
import { LocalDate } from "@dafne/frontend-ui/components/local-date";
import { PlainDate } from "@dafne/frontend-ui/components/plain-date";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@dafne/frontend-ui/components/table";
import { formatCurrency } from "@dafne/frontend-ui/lib/currencies";
import { activitiesTable } from "@/lib/activities-table";
import type { DashboardSummary } from "@/lib/dashboard";
import { invoicesTable } from "@/lib/invoices-table";
import { quotationsTable } from "@/lib/quotations-table";
import { salesOrdersTable } from "@/lib/sales-orders-table";
import { cn } from "cn";

const DAY = 24 * 60 * 60 * 1000;

/** Whole days from a calendar date (read in UTC, as stored) to today. */
function daysSince(date: string) {
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((today - new Date(date).getTime()) / DAY);
}

/**
 * The home page's figures and short lists (GET /dashboard): what is owed,
 * what is in the pipeline, what to do. A server component: render it inside
 * a Suspense boundary.
 */
export async function Dashboard() {
  const [res, locale, t] = await Promise.all([
    backendFetch("/dashboard"),
    getLocale(),
    getTranslations(),
  ]);
  const summary: DashboardSummary = await res.json();
  const money = (value: number) => formatCurrency(value, locale);
  const percent = (value: number, signed = false) =>
    new Intl.NumberFormat(locale, {
      style: "percent",
      maximumFractionDigits: 0,
      signDisplay: signed ? "exceptZero" : "auto",
    }).format(value);

  const { receivables, invoiced, pipeline, winRate, openSalesOrders, activities } = summary;
  const closed = winRate.accepted + winRate.rejected + winRate.expired;
  const delta =
    invoiced.lastMonth.amount > 0
      ? invoiced.thisMonth.amount / invoiced.lastMonth.amount - 1
      : null;

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Kpi
          icon={<ReceiptIcon />}
          title={t("dashboard.kpi.receivables")}
          value={money(receivables.amount)}
          hint={t("dashboard.kpi.receivablesHint", { count: receivables.count })}
          alert={
            receivables.overdue.count > 0
              ? t("dashboard.kpi.overdue", { amount: money(receivables.overdue.amount) })
              : undefined
          }
        />
        <Kpi
          icon={<TrendingUpIcon />}
          title={t("dashboard.kpi.invoicedThisMonth")}
          value={money(invoiced.thisMonth.amount)}
          hint={
            delta === null
              ? t("dashboard.kpi.noLastMonth")
              : t("dashboard.kpi.vsLastMonth", { delta: percent(delta, true) })
          }
        />
        <Kpi
          icon={<FileTextIcon />}
          title={t("dashboard.kpi.pipeline")}
          value={money(pipeline.amount)}
          hint={t("dashboard.kpi.pipelineHint", { count: pipeline.count })}
        />
        <Kpi
          icon={<TrendingUpIcon />}
          title={t("dashboard.kpi.winRate")}
          value={winRate.rate === null ? "–" : percent(winRate.rate)}
          hint={
            winRate.rate === null
              ? t("dashboard.kpi.noWinRate", { days: DASHBOARD_WIN_RATE_DAYS })
              : t("dashboard.kpi.winRateHint", {
                  accepted: winRate.accepted,
                  closed,
                  days: DASHBOARD_WIN_RATE_DAYS,
                })
          }
        />
        <Kpi
          icon={<PackageIcon />}
          title={t("dashboard.kpi.openSalesOrders")}
          value={String(openSalesOrders.count)}
          hint={t("dashboard.kpi.openSalesOrdersHint", { amount: money(openSalesOrders.amount) })}
        />
        <Kpi
          icon={<CalendarCheckIcon />}
          title={t("dashboard.kpi.activities")}
          value={String(activities.dueToday)}
          alert={
            activities.overdue > 0
              ? t("dashboard.kpi.activitiesOverdue", { count: activities.overdue })
              : undefined
          }
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <QuickList
          title={t("dashboard.lists.overdueInvoices")}
          seeAll={`${invoicesTable.path}?status=sent&sort=dueAt`}
          seeAllLabel={t("dashboard.lists.seeAll")}
          empty={summary.overdueInvoices.length === 0 ? t("dashboard.lists.overdueInvoicesEmpty") : undefined}
          head={[
            t("dashboard.lists.number"),
            t("dashboard.lists.customer"),
            t("dashboard.lists.dueAt"),
            t("dashboard.lists.daysOverdue"),
            t("dashboard.lists.amount"),
          ]}
        >
          {summary.overdueInvoices.map((invoice) => (
            <TableRow key={invoice.id}>
              <TableCell>
                <Link className="font-medium hover:underline" href={`${invoicesTable.path}/${invoice.id}`}>
                  {invoice.id}
                </Link>
              </TableCell>
              <TableCell>{invoice.customer.name}</TableCell>
              <TableCell>
                <PlainDate value={invoice.dueAt} />
              </TableCell>
              <TableCell className="text-destructive">{daysSince(invoice.dueAt)}</TableCell>
              <TableCell className="text-right tabular-nums">{money(invoice.amount)}</TableCell>
            </TableRow>
          ))}
        </QuickList>

        <QuickList
          title={t("dashboard.lists.expiringQuotations")}
          description={t("dashboard.lists.expiringQuotationsHint", { days: DASHBOARD_EXPIRING_DAYS })}
          seeAll={`${quotationsTable.path}?status=sent&sort=validUntil`}
          seeAllLabel={t("dashboard.lists.seeAll")}
          empty={
            summary.expiringQuotations.length === 0
              ? t("dashboard.lists.expiringQuotationsEmpty", { days: DASHBOARD_EXPIRING_DAYS })
              : undefined
          }
          head={[
            t("dashboard.lists.number"),
            t("dashboard.lists.customer"),
            t("dashboard.lists.validUntil"),
            t("dashboard.lists.amount"),
          ]}
        >
          {summary.expiringQuotations.map((quotation) => (
            <TableRow key={quotation.id}>
              <TableCell>
                <Link className="font-medium hover:underline" href={`${quotationsTable.path}/${quotation.id}`}>
                  {quotation.id}
                </Link>
              </TableCell>
              <TableCell>{quotation.customer.name}</TableCell>
              <TableCell>
                <PlainDate value={quotation.validUntil} />
              </TableCell>
              <TableCell className="text-right tabular-nums">{money(quotation.amount)}</TableCell>
            </TableRow>
          ))}
        </QuickList>

        <QuickList
          title={t("dashboard.lists.openActivities")}
          seeAll={`${activitiesTable.path}?status=open&sort=dueDate`}
          seeAllLabel={t("dashboard.lists.seeAll")}
          empty={summary.openActivities.length === 0 ? t("dashboard.lists.openActivitiesEmpty") : undefined}
          head={[t("dashboard.lists.activity"), t("dashboard.lists.type"), t("dashboard.lists.dueDate")]}
        >
          {summary.openActivities.map((activity) => {
            const overdue = activity.dueDate !== null && daysSince(activity.dueDate) > 0;
            return (
              <TableRow key={activity.id}>
                <TableCell>
                  <Link className="font-medium hover:underline" href={`${activitiesTable.path}/${activity.id}`}>
                    {activity.name}
                  </Link>
                </TableCell>
                <TableCell>{t(`activities.type.${activity.type}`)}</TableCell>
                <TableCell className={cn('text-right', overdue ? "text-destructive" : undefined)}>
                  {activity.dueDate === null ? (
                    <span className="text-muted-foreground">{t("dashboard.lists.noDueDate")}</span>
                  ) : (
                    <LocalDate value={activity.dueDate} />
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </QuickList>

        <QuickList
          title={t("dashboard.lists.salesOrdersToInvoice")}
          seeAll={salesOrdersTable.path}
          seeAllLabel={t("dashboard.lists.seeAll")}
          empty={
            summary.salesOrdersToInvoice.length === 0 ? t("dashboard.lists.salesOrdersToInvoiceEmpty") : undefined
          }
          head={[
            t("dashboard.lists.number"),
            t("dashboard.lists.customer"),
            t("dashboard.lists.status"),
            t("dashboard.lists.toInvoice"),
          ]}
        >
          {summary.salesOrdersToInvoice.map((order) => (
            <TableRow key={order.id}>
              <TableCell>
                <Link className="font-medium hover:underline" href={`${salesOrdersTable.path}/${order.id}`}>
                  {order.type.id} {order.id}
                </Link>
              </TableCell>
              <TableCell>{order.customer.name}</TableCell>
              <TableCell>
                <Badge variant="secondary">{t(`salesOrders.status.${order.status}`)}</Badge>
              </TableCell>
              <TableCell className="text-right tabular-nums">{money(order.amountToInvoice)}</TableCell>
            </TableRow>
          ))}
        </QuickList>
      </div>
    </div>
  );
}

/** A stat tile: a figure, what it is, and a line of context (or a warning). */
function Kpi({
  icon,
  title,
  value,
  hint,
  alert,
}: {
  icon: ReactNode;
  title: string;
  value: string;
  hint?: string;
  alert?: string;
}) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardDescription>{title}</CardDescription>
        <CardAction className="text-muted-foreground [&_svg]:size-4">{icon}</CardAction>
        <CardTitle className="text-2xl font-semibold tabular-nums">{value}</CardTitle>
      </CardHeader>
      {(hint || alert) && (
        <CardContent className="flex flex-col gap-0.5 text-xs">
          {hint && <span className="text-muted-foreground">{hint}</span>}
          {alert && (
            <span className="flex items-center gap-1 text-destructive">
              <AlertCircleIcon className="size-3.5" />
              {alert}
            </span>
          )}
        </CardContent>
      )}
    </Card>
  );
}

/** A card with a short table and a link to the whole, filtered list. */
function QuickList({
  title,
  description,
  seeAll,
  seeAllLabel,
  head,
  empty,
  children,
}: {
  title: string;
  description?: string;
  seeAll: string;
  seeAllLabel: string;
  head: string[];
  /** Shown instead of the table when there are no rows. */
  empty?: string;
  children: ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
        <CardAction>
          <Button variant="link" size="sm" nativeButton={false} render={<Link href={seeAll} />}>
            {seeAllLabel}
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        {empty ? (
          <p className="py-6 text-center text-sm text-muted-foreground">{empty}</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                {head.map((label, index) => (
                  <TableHead key={label} className={index === head.length - 1 ? "text-right" : undefined}>
                    {label}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>{children}</TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
