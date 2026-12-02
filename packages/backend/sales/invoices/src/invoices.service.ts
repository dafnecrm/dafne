import { InjectDrizzle } from '@nestjs/drizzle';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';

import {
  and,
  asc,
  desc,
  eq,
  isNull,
  ilike,
  ne,
  type Column,
  type SQL
} from 'drizzle-orm';
import {
  INVOICE_FILTER_FIELDS,
  type InvoiceStatus,
  type InvoiceFilterField,
  type InvoiceBody,
  type InvoiceDetail,
  type InvoicesList,
  type ListInvoicesQuery,
  type SalesOrderItemBody,
  msg,
} from '@dafne/contracts';
import { currentLocale, PostgresErrorCode, rethrowPostgresError } from '@dafne/backend-common';
import { priceItems, ProductsService, type PricedItem } from '@dafne/backend-products';
import { CrudHooksRegistry, type Actor, type CrudHooks, type CrudService } from '@dafne/backend-crud';
import { INVOICES_RESOURCE } from './invoice.changelog.js';
import { InjectStateMachine, type StateMachine } from '@dafne/backend-fsm';
import { ownDataUserId, type SessionUser } from '@dafne/backend-session';
import { INVOICE_STATE_MACHINE } from './invoice.transition.js';
import { itemProduct, salesOrderTypeDescription, salesOrderTypeSummary, schema, uomSummary, type Database, seesCustomer, visibleViaCustomer, type Executor, type Transaction, paymentTermDescription } from '@dafne/backend-database-sales';

export const INVOICES_DEFAULT_PAGE_SIZE = 20;

/** Options of `InvoicesService.create` for an invoice made from a sales order. */
export interface CreateInvoiceOptions {
  /** The caller's transaction (e.g. the sales order's transition). */
  tx?: Transaction;
  /** Prices the items keep when they match (see `priceItems`). */
  prices?: PricedItem[];
}

const { invoice, invoiceItem, customer, salesOrder, salesOrderType, paymentTerm, paymentTermTranslation } = schema;

/**
 * Turns the Postgres errors a body can cause into client errors (400): a
 * customer, a sales order or an item's product or unit that doesn't exist.
 */
const rethrowConstraint = rethrowPostgresError([
  {
    code: PostgresErrorCode.FOREIGN_KEY_VIOLATION,
    constraint: /customer_id/,
    error: () => new BadRequestException([`customerId: ${msg('invoices.customerId.notFound')}`]),
  },
  {
    code: PostgresErrorCode.FOREIGN_KEY_VIOLATION,
    constraint: /sales_order_id/,
    error: () => new BadRequestException([`salesOrderId: ${msg('invoices.salesOrderId.notFound')}`]),
  },
  {
    code: PostgresErrorCode.FOREIGN_KEY_VIOLATION,
    constraint: /product_id/,
    error: () => new BadRequestException([`items: ${msg('salesOrders.items.productId.notFound')}`]),
  },
  {
    code: PostgresErrorCode.FOREIGN_KEY_VIOLATION,
    constraint: /uom_id/,
    error: () => new BadRequestException([`items: ${msg('salesOrders.items.uomId.notFound')}`]),
  },
]);

/** Escapes LIKE wildcards so the value is matched literally. */
const escapeLike = (value: string) => value.replace(/[\\%_]/g, '\\$&');

/**
 * Filters matched exactly (the id and the keys to other records), with how
 * their query param becomes the column's value; the others contain the text.
 */
const EXACT_FILTERS: Partial<
  Record<InvoiceFilterField, (value: string) => number | string>
> = {
  id: Number,
  customerId: Number,
  salesOrderId: Number,
};

/** Invoices that haven't been deleted. */
const notDeleted = isNull(invoice.deletedAt);

/**
 * The invoices the current user may see (all of them, unless they see
 * only their own: docs/architecture.md, "Data scope").
 */
const scope = () => {
  const me = ownDataUserId();
  return me ? visibleViaCustomer(me, invoice) : undefined;
};

/** The same, for a relational query's `where` (nothing when unscoped). */
const rawScope = () => {
  const me = ownDataUserId();
  return me ? { RAW: (t: typeof invoice) => visibleViaCustomer(me, t) } : {};
};

/** 400 when a user who sees only their own records picks another's customer. */
async function assertCustomer(db: Pick<Database, 'select'>, customerId: number) {
  const me = ownDataUserId();
  if (me && !(await seesCustomer(db, me, customerId))) {
    throw new BadRequestException([`customerId: ${msg('invoices.customerId.notFound')}`]);
  }
}

/** Only the user's ID and name, for "created by" / "updated by". */
const userSummary = { columns: { id: true, name: true } } as const;


@Injectable()
export class InvoicesService implements CrudService<
  number,
  ListInvoicesQuery,
  InvoicesList,
  InvoiceBody,
  InvoiceDetail
> {
  /** Runs the writes with the hooks registered on `invoices`. */
  private readonly hooks: CrudHooks<number, InvoiceBody, InvoiceDetail>;

  constructor(
    @InjectDrizzle() private readonly db: Database,
    @InjectStateMachine(INVOICE_STATE_MACHINE)
    private readonly stateMachine: StateMachine<InvoiceStatus, number>,
    registry: CrudHooksRegistry,
    private readonly products: ProductsService,
  ) {
    this.hooks = registry.for(INVOICES_RESOURCE, {
      db,
      load: (id, tx) => this.get(id, tx),
    });
  }

  /**
   * Lists invoices that aren't deleted, paged and sorted, filtered by
   * every field given (AND, each matching text the field contains).
   */
  async list(query: ListInvoicesQuery = {}): Promise<InvoicesList> {
    const {
      limit = INVOICES_DEFAULT_PAGE_SIZE,
      offset = 0,
      sortBy = 'id',
      sortDirection = 'desc',
    } = query;
    const { db } = this;
    const filters = INVOICE_FILTER_FIELDS.flatMap((field) => {
      const value = query[field]?.trim();
      if (!value) {
        return [];
      }
      const exact = EXACT_FILTERS[field];
      // As a plain Column: eq can't type a union of columns against number | string.
      return [
        exact
          ? eq(invoice[field] as Column, exact(value))
          : ilike(invoice[field], `%${escapeLike(value)}%`),
      ];
    });
    const where = and(notDeleted, scope(), ...filters) as SQL;
    const direction = sortDirection === 'asc' ? asc : desc;
    const locale = currentLocale()

    const [rows, total] = await Promise.all([
      db
        .select({
          id: invoice.id,
          customerId: invoice.customerId,
          customer: { id: customer.id, name: customer.name },
          salesOrderId: invoice.salesOrderId,
          // One level of nesting only: the order's type goes under it below.
          salesOrderType: {
            id: salesOrderType.id,
            description: salesOrderTypeDescription(currentLocale())(salesOrderType),
          },
          status: invoice.status,
          dueAt: invoice.dueAt,
          notes: invoice.notes,
          createdAt: invoice.createdAt,
          updatedAt: invoice.updatedAt,
        })
        .from(invoice)
        .innerJoin(customer, eq(customer.id, invoice.customerId))
        .innerJoin(salesOrder, eq(salesOrder.id, invoice.salesOrderId))
        .innerJoin(salesOrderType, eq(salesOrderType.id, salesOrder.typeId))
        .leftJoin(paymentTerm, eq(paymentTerm.id, invoice.paymentTermId))
        .where(where)
        .orderBy(direction(invoice[sortBy]), asc(invoice.id))
        .limit(limit)
        .offset(offset),
      db.$count(invoice, where),
    ]);

    const invoices = rows.map(({ salesOrderType: type, ...row }) => ({
      ...row,
      salesOrder: { id: row.salesOrderId, type },
    }));
    return { items: invoices, total, limit, offset };
  }

  /**
   * The positions of the sales order's items that its invoices already
   * hold (by position: invoices copy them from the order), sorted. Deleted
   * and cancelled invoices don't count.
   */
  async invoicedPositions(salesOrderId: number): Promise<number[]> {
    const rows = await this.db
      .selectDistinct({ position: invoiceItem.position })
      .from(invoiceItem)
      .innerJoin(invoice, eq(invoice.id, invoiceItem.invoiceId))
      .where(
        and(
          eq(invoice.salesOrderId, salesOrderId),
          isNull(invoice.deletedAt),
          ne(invoice.status, 'cancelled'),
          scope(),
        ),
      )
      .orderBy(asc(invoiceItem.position));
    return rows.map((row) => row.position);
  }

  /**
   * One invoice that isn't deleted, with its items, who created and last
   * updated it. Throws 404 otherwise.
   */
  async get(id: number, db: Executor = this.db): Promise<InvoiceDetail> {
    const locale = currentLocale();
    const found = await db.query.invoice.findFirst({
      where: { id, deletedAt: { isNull: true }, ...rawScope() },
      columns: { createdById: false, updatedById: false },
      with: {
        createdBy: userSummary,
        updatedBy: userSummary,
        paymentTerm: {
          columns: { id: true,  days: true },
          extras: { description: paymentTermDescription(locale) }
        },
        customer: {
          columns: { id: true, name: true }
        },
        salesOrder: {
          columns: { id: true },
          with: { type: salesOrderTypeSummary(locale) },
        },
        items: {
          columns: { invoiceId: false },
          orderBy: { position: 'asc' },
          with: { product: itemProduct(locale), uom: uomSummary(locale) },
        },
      },
    });
    if (!found) {
      throw new NotFoundException(msg('invoices.notFound'));
    }
    return { ...found, nextStatuses: this.nextStatuses(found.status) };
  }

  /**
   * Creates an invoice, born in draft; `actor` is the creator. Its items
   * keep the prices of `prices` they match (same position, product, unit and
   * quantity), the others are priced from their products; `tx` writes it in
   * the caller's transaction. Runs the hooks registered on `invoices`
   * (CrudHooksModule.forFeature), in one transaction.
   */
  async create(
    body: InvoiceBody,
    actor: Actor,
    { tx: outer, prices = [] }: CreateInvoiceOptions = {},
  ): Promise<InvoiceDetail> {
    // One instant for both: createdAt and updatedAt start equal.
    const now = new Date();
    return this.hooks
      .create({ body, actor, tx: outer }, async ({ tx, body }) => {
        // Internal creates (a transition's hook, in its transaction) follow a record already in scope.
        if (!outer) {
          await assertCustomer(tx, body.customerId);
        }
        // The id is serial: the database picks it.
        const [{ id }] = await tx
          .insert(invoice)
          .values({
            customerId: body.customerId,
            salesOrderId: body.salesOrderId,
            paymentTermId: body.paymentTermId,
            dueAt: body.dueAt,
            notes: body.notes,
            createdAt: now,
            updatedAt: now,
            createdById: actor.id,
            updatedById: actor.id,
          })
          .returning({ id: invoice.id });
        await this.insertInvoiceItems(tx, id, body.items, prices);
        // Born in draft: another status is a status change.
        if (body.status) {
          await this.stateMachine.transition(id, body.status, {
            tx,
            user: actor,
          });
        }
        return id;
      })
      .catch(rethrowConstraint);
  }

  /**
   * Replaces an invoice's fields and items; `actor` is the editor.
   * Unchanged items keep their price. Throws 404 if the invoice doesn't
   * exist or is deleted.
   */
  async update(
    id: number,
    body: InvoiceBody,
    actor: Actor,
  ): Promise<InvoiceDetail> {
    return this.hooks
      .update({ id, body, actor }, async ({ tx, body }) => {
        await assertCustomer(tx, body.customerId);
        const result = await tx
          .update(invoice)
          .set({
            customerId: body.customerId,
            salesOrderId: body.salesOrderId,
            paymentTermId: body.paymentTermId,
            dueAt: body.dueAt,
            notes: body.notes,
            updatedById: actor.id,
            // The time of this change.
            updatedAt: new Date(),
          })
          .where(and(eq(invoice.id, id), notDeleted, scope()));
        if (result.rowCount === 0) {
          throw new NotFoundException(msg('invoices.notFound'));
        }
        // The items are written again: unchanged ones keep their price.
        const previous = await tx
          .select({
            position: invoiceItem.position,
            productId: invoiceItem.productId,
            uomId: invoiceItem.uomId,
            quantity: invoiceItem.quantity,
            price: invoiceItem.price,
          })
          .from(invoiceItem)
          .where(eq(invoiceItem.invoiceId, id));
        await tx.delete(invoiceItem).where(eq(invoiceItem.invoiceId, id));
        await this.insertInvoiceItems(tx, id, body.items, previous);
        // A status that changes moves through the state machine, in the same transaction.
        if (body.status) {
          await this.stateMachine.transition(id, body.status, {
            tx,
            user: actor,
          });
        }
      })
      .catch(rethrowConstraint);
  }

  /**
   * Deletes an invoice logically: sets deletedAt, so it disappears
   * from the API but stays in the database. Throws 404 if already deleted.
   */
  async delete(id: number, actor: Actor): Promise<void> {
    await this.hooks.delete({ id, actor }, async ({ tx }) => {
      const now = new Date();
      const result = await tx
        .update(invoice)
        .set({ deletedAt: now, updatedAt: now, updatedById: actor.id })
        .where(and(eq(invoice.id, id), notDeleted, scope()));
      if (result.rowCount === 0) {
        throw new NotFoundException(msg('invoices.notFound'));
      }
    });
  }

  /**
   * Moves an invoice to `status` through its state machine; `user` is
   * who asks. Throws 404 if it doesn't exist or is deleted, 400 if the
   * status can't follow the current one, 403 if a guard says no.
   */
  async changeInvoiceStatus(
    id: number,
    status: InvoiceStatus,
    user: SessionUser,
  ): Promise<InvoiceDetail> {
    // 404 outside the user's scope: the state machine reads by id only.
    await this.get(id);
    await this.stateMachine.transition(id, status, { user });
    return this.get(id);
  }

  /** The statuses an invoice in `status` can move to (see INVOICE_STATES). */
  nextStatuses(status: InvoiceStatus): InvoiceStatus[] {
    return this.stateMachine.nextStatuses(status);
  }

  /** Prices the items (see `priceItems`) and inserts them into the invoice's. */
  private async insertInvoiceItems(
    tx: Transaction,
    invoiceId: number,
    items: SalesOrderItemBody[],
    previous: PricedItem[] = [],
  ): Promise<void> {
    if (!items.length) {
      return;
    }
    const rows = await priceItems(this.products, tx, items, previous);
    // Invoice items have no base quantity column: only the priced fields.
    await tx.insert(invoiceItem).values(
      rows.map(({ position, productId, quantity, uomId, price }) => ({
        invoiceId,
        position,
        productId,
        quantity,
        uomId,
        price,
      })),
    );
  }
}
