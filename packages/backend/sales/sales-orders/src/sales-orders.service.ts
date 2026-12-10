import { InjectDrizzle } from '@nestjs/drizzle';
import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { and, asc, desc, eq, exists, isNull, ilike, ne, notExists, sql, type Column, type SQL } from 'drizzle-orm';
import { QueryBuilder } from 'drizzle-orm/pg-core';
import {
  SALES_ORDER_FILTER_FIELDS,
  type SalesOrderFilterField,
  type SalesOrderBody,
  type SalesOrderDetail,
  type SalesOrderDetailItem,
  type SalesOrdersList,
  type ListSalesOrdersQuery,
  msg,
  type SalesOrderItemBody,
  type PriceItemsBody,
  type PricedDocumentItem,
} from '@dafne/contracts';
import { currentLocale, PostgresErrorCode, rethrowPostgresError } from '@dafne/backend-common';
import { InjectStateMachine, StateMachine } from '@dafne/backend-fsm';
import { priceItems, ProductsService, type PricedItem } from '@dafne/backend-products';
import { PricingService } from '@dafne/backend-pricing';
import { ownDataUserId, type SessionUser } from '@dafne/backend-session';
import type { SalesOrderStatus } from '@dafne/contracts';
import { SALES_ORDER_STATE_MACHINE } from './sales-order.states.js';
import { SALES_ORDERS_RESOURCE } from './sales-order.changelog.js';
import { CrudHooksRegistry, type Actor, type CrudHooks, type CrudService } from '@dafne/backend-crud';
import { itemProduct, salesOrderTypeDescription, salesOrderTypeSummary, schema, uomSummary, type Database, seesCustomer, visibleViaCustomer, type Executor, type Transaction } from '@dafne/backend-database-sales';

export const SALES_ORDERS_DEFAULT_PAGE_SIZE = 20;

/** Options of `SalesOrdersService.create` for an order made from a quotation. */
export interface CreateSalesOrderOptions {
  /** The caller's transaction (e.g. the quotation's transition). */
  tx?: Transaction;
  /** The quotation it's made from. */
  quotationId?: number | null;
  /** Prices the items keep when they match (see `priceItems`). */
  prices?: PricedItem[];
}

const { salesOrder, salesOrderItem, customer, salesOrderType, invoice, invoiceItem } = schema;

/** Escapes LIKE wildcards so the value is matched literally. */
const escapeLike = (value: string) => value.replace(/[\\%_]/g, '\\$&');

/**
 * Filters matched exactly (the id and the keys to other records), with how
 * their query param becomes the column's value; the others contain the text.
 */
const EXACT_FILTERS: Partial<Record<SalesOrderFilterField, (value: string) => number | string>> = {
  id: Number,
  customerId: Number,
  typeId: String,
  quotationId: Number,
};

/** Sales orders that haven't been deleted. */
const notDeleted = isNull(salesOrder.deletedAt);

/**
 * The sales orders the current user may see (all of them, unless they see
 * only their own: docs/architecture.md, "Data scope").
 */
const scope = () => {
  const me = ownDataUserId();
  return me ? visibleViaCustomer(me, salesOrder) : undefined;
};

/** The same, for a relational query's `where` (nothing when unscoped). */
const rawScope = () => {
  const me = ownDataUserId();
  return me ? { RAW: (t: typeof salesOrder) => visibleViaCustomer(me, t) } : {};
};

/** 400 when a user who sees only their own records picks another's customer. */
async function assertCustomer(db: Pick<Database, 'select'>, customerId: number) {
  const me = ownDataUserId();
  if (me && !(await seesCustomer(db, me, customerId))) {
    throw new BadRequestException([`customerId: ${msg('salesOrders.customerId.notFound')}`]);
  }
}

const qb = new QueryBuilder();

/**
 * The order has an item that no invoice holds: none of the order's
 * invoices (not deleted, not cancelled) has an item at its position.
 */
export const hasUninvoicedItem = exists(
  qb
    .select({ one: sql`1` })
    .from(salesOrderItem)
    .where(
      and(
        eq(salesOrderItem.orderId, salesOrder.id),
        notExists(
          qb
            .select({ one: sql`1` })
            .from(invoiceItem)
            .innerJoin(invoice, eq(invoice.id, invoiceItem.invoiceId))
            .where(
              and(
                eq(invoice.salesOrderId, salesOrderItem.orderId),
                eq(invoiceItem.position, salesOrderItem.position),
                isNull(invoice.deletedAt),
                ne(invoice.status, 'cancelled'),
              ),
            ),
        ),
      ),
    ),
);

/** The user's ID, name, email and role, for "created by" / "updated by". */
const userSummary = { columns: { id: true, name: true, email: true, role: true } } as const;

/** An item's product and unit, their names in `locale`. */
const itemWith = (locale: string) =>
  ({ product: itemProduct(locale), uom: uomSummary(locale) }) as const;

/** Only the customer's ID and name, for "customer". */
const customerSummary = { columns: { id: true, name: true } } as const;

/**
 * Turns the Postgres errors a body can cause into client errors (400): a
 * customer, a type or an item's product that doesn't exist.
 */
const rethrowConstraint = rethrowPostgresError([
  {
    code: PostgresErrorCode.FOREIGN_KEY_VIOLATION,
    constraint: 'sales_order_type_sales_order_type_id_fkey',
    error: () => new BadRequestException([`typeId: ${msg('salesOrders.typeId.notFound')}`]),
  },
  {
    code: PostgresErrorCode.FOREIGN_KEY_VIOLATION,
    constraint: /customer_id/,
    error: () => new BadRequestException([`customerId: ${msg('salesOrders.customerId.notFound')}`]),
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

@Injectable()
export class SalesOrdersService
  implements
    CrudService<
      number,
      ListSalesOrdersQuery,
      SalesOrdersList,
      SalesOrderBody,
      SalesOrderDetail
    >
{
  logger = new Logger(SalesOrdersService.name);

  /** Runs the writes with the hooks registered on `sales-orders`. */
  private readonly hooks: CrudHooks<number, SalesOrderBody, SalesOrderDetail>;

  constructor(
    @InjectDrizzle() private readonly db: Database,
    @InjectStateMachine(SALES_ORDER_STATE_MACHINE)
    private readonly stateMachine: StateMachine<SalesOrderStatus, number>,
    registry: CrudHooksRegistry,
    private readonly products: ProductsService,
    private readonly pricing: PricingService,
  ) {
    this.hooks = registry.for(SALES_ORDERS_RESOURCE, { db, load: (id, tx) => this.get(id, tx) });
  }

  /**
   * Lists sales orders that aren't deleted, paged and sorted, filtered by
   * every field given (AND, each matching text the field contains).
   */
  async list(query: ListSalesOrdersQuery = {}): Promise<SalesOrdersList> {
    const { limit = SALES_ORDERS_DEFAULT_PAGE_SIZE, offset = 0, sortBy = 'id', sortDirection = 'desc' } = query;
    const { db } = this;
    const filters = SALES_ORDER_FILTER_FIELDS.flatMap((field) => {
      const value = query[field]?.trim();
      if (!value) {
        return [];
      }
      const exact = EXACT_FILTERS[field];
      // As a plain Column: eq can't type a union of columns against number | string.
      return [exact ? eq(salesOrder[field] as Column, exact(value)) : ilike(salesOrder[field], `%${escapeLike(value)}%`)];
    });
    if (query.invoiceable) {
      filters.push(hasUninvoicedItem);
    }
    const where = and(notDeleted, scope(), ...filters) as SQL;
    const direction = sortDirection === 'asc' ? asc : desc;

    const [salesOrders, total] = await Promise.all([
      db
        .select({
          id: salesOrder.id,
          status: salesOrder.status,
          customerId: salesOrder.customerId,
          typeId: salesOrder.typeId,
          quotationId: salesOrder.quotationId,
          createdAt: salesOrder.createdAt,
          updatedAt: salesOrder.updatedAt,
          customer: {
            id: customer.id,
            name: customer.name,
          },
          type: {
            id: salesOrderType.id,
            description: salesOrderTypeDescription(currentLocale())(salesOrderType),
          },
          itemsCount: db.$count(salesOrderItem, eq(salesOrderItem.orderId, salesOrder.id))
        })
        .from(salesOrder)
        .innerJoin(customer, eq(customer.id, salesOrder.customerId))
        .innerJoin(salesOrderType, eq(salesOrderType.id, salesOrder.typeId))
        .where(where)
        .orderBy(direction(salesOrder[sortBy]), asc(salesOrder.id))
        .limit(limit)
        .offset(offset),
      db.$count(salesOrder, where),
    ]);

    return { items: salesOrders, total, limit, offset };
  }

  /**
   * One sales order that isn't deleted, with who created and last
   * updated it and the statuses it can move to. Throws 404 otherwise.
   */
  async get(id: number, db: Executor = this.db): Promise<SalesOrderDetail> {
    const locale = currentLocale();
    const found = await db.query.salesOrder.findFirst({
      where: { id, deletedAt: { isNull: true }, ...rawScope() },
      columns: { createdById: false, updatedById: false },
      with: {
        createdBy: userSummary,
        updatedBy: userSummary,
        customer: customerSummary,
        type: salesOrderTypeSummary(locale),
        items: {
          columns: { orderId: false },
          with: itemWith(locale),
        },
      },
    });

    if (!found) {
      throw new NotFoundException(msg('salesOrders.notFound'));
    }

    return { ...found, nextStatuses: this.nextStatuses(found.status) };
  }

  /**
   * The item at `position` of a sales order that isn't deleted, with all
   * its columns and its product. Throws 404 otherwise.
   */
  async getSalesOrderItem(orderId: number, position: number): Promise<SalesOrderDetailItem> {
    const found = await this.db.query.salesOrderItem.findFirst({
      where: { orderId, position, salesOrder: { deletedAt: { isNull: true }, ...rawScope() } },
      columns: { orderId: false },
      with: itemWith(currentLocale()),
    });
    if (!found) {
      throw new NotFoundException(msg('salesOrders.items.notFound'));
    }
    return found;
  }

  /**
   * Creates a sales order; `actor` is the creator. With `quotationId` it's
   * the order of that quotation (accepted), and its items keep the prices
   * of `prices` they match (same position, product, unit and quantity);
   * `tx` writes it in the caller's transaction.
   */
  async create(
    body: SalesOrderBody,
    actor: Actor,
    { tx: outer, quotationId = null, prices = [] }: CreateSalesOrderOptions = {},
  ): Promise<SalesOrderDetail> {
    // One instant for both: createdAt and updatedAt start equal.
    const now = new Date();

    return this.hooks
      .create({ body, actor, tx: outer }, async ({ tx, body }) => {
        // Internal creates (a transition's hook, in its transaction) follow a record already in scope.
        if (!outer) {
          await assertCustomer(tx, body.customerId);
        }
        // Born in draft: another status goes through the state machine.
        const [{ id }] = await tx
          .insert(salesOrder)
          .values({
            notes: body.notes,
            customerId: body.customerId,
            typeId: body.typeId,
            quotationId,
            createdAt: now,
            updatedAt: now,
            createdById: actor.id,
            updatedById: actor.id,
          })
          .returning({ id: salesOrder.id });

        await this.insertSalesOrderItems(tx, id, body, prices);

        // After the items, as in update: the guards see the order as saved.
        if (body.status) {
          await this.stateMachine.transition(id, body.status, { tx, user: actor });
        }
        return id;
      })
      .catch(rethrowConstraint);
  }

  /**
   * Replaces a sales order's fields; `actor` is the editor. Unchanged items
   * keep their price, unless `reprice`: then every item is priced anew from
   * its product's price. Throws 404 if the sales order doesn't exist or is
   * deleted.
   */
  async update(
    id: number,
    body: SalesOrderBody,
    actor: Actor,
    { reprice = false }: { reprice?: boolean } = {},
  ): Promise<SalesOrderDetail> {
    return this.hooks.update({ id, body, actor }, async ({ tx, body }) => {
      await assertCustomer(tx, body.customerId);
      const result = await tx
        .update(salesOrder)
        .set({
          notes: body.notes,
          customerId: body.customerId,
          typeId: body.typeId,
          updatedById: actor.id,
          // The time of this change.
          updatedAt: new Date(),
        })
        .where(and(eq(salesOrder.id, id), notDeleted, scope()));

      if (result.rowCount === 0) {
        throw new NotFoundException(msg('salesOrders.notFound'));
      }

      // The items are written again: unchanged ones keep their price, but
      // when repricing (no previous items, so none is kept).
      const previous = reprice
        ? []
        : await tx
            .select({
              position: salesOrderItem.position,
              productId: salesOrderItem.productId,
              uomId: salesOrderItem.uomId,
              quantity: salesOrderItem.quantity,
              price: salesOrderItem.price,
              listPrice: salesOrderItem.listPrice,
              discountPercent: salesOrderItem.discountPercent,
              priceConditionId: salesOrderItem.priceConditionId,
            })
            .from(salesOrderItem)
            .where(eq(salesOrderItem.orderId, id));
      await tx.delete(salesOrderItem).where(eq(salesOrderItem.orderId, id));
      await this.insertSalesOrderItems(tx, id, body, previous);
      
      // After the items: the guards see the order as saved.
      if (body.status) {
        await this.stateMachine.transition(id, body.status, { tx, user: actor });
      }
    }).catch(rethrowConstraint);
  }

  /**
   * Deletes a sales order logically: sets deletedAt, so it disappears
   * from the API but stays in the database. Throws 404 if already deleted.
   */
  async delete(id: number, actor: Actor): Promise<void> {
    await this.hooks.delete({ id, actor }, async ({ tx }) => {
      const now = new Date();
      const result = await tx
        .update(salesOrder)
        .set({ deletedAt: now, updatedAt: now, updatedById: actor.id })
        .where(and(eq(salesOrder.id, id), notDeleted, scope()));
      if (result.rowCount === 0) {
        throw new NotFoundException(msg('salesOrders.notFound'));
      }
    });
  }

  /**
   * Moves a sales order to `status` through its state machine; `user` is
   * the editor. Throws 404 if it doesn't exist or is deleted, 400 if the
   * status can't follow the current one, 403 if a guard says no.
   */
  async changeSalesOrderStatus(id: number, status: SalesOrderStatus, user: SessionUser): Promise<SalesOrderDetail> {
    // 404 outside the user's scope: the state machine reads by id only.
    await this.get(id);
    await this.stateMachine.transition(id, status, { user });
    return this.get(id);
  }

  /** The statuses an order in `status` can move to (see SALES_ORDER_STATES). */
  nextStatuses(status: SalesOrderStatus): SalesOrderStatus[] {
    return this.stateMachine.nextStatuses(status);
  }

  /**
   * Prices items as saving them in a new document of `customerId` and
   * `typeId` would, today, without writing anything: the forms show the
   * discounts before saving. 400 when a product doesn't exist or can't be
   * sold in its unit, or when the customer is outside the user's scope.
   */
  async priceItems({ customerId, typeId, items }: PriceItemsBody): Promise<PricedDocumentItem[]> {
    return this.db.transaction(async (tx) => {
      if (customerId !== null) {
        await assertCustomer(tx, customerId);
      }
      const pricer = await this.pricing.pricer({ customerId, attributes: { salesOrderTypeId: typeId } }, tx);
      const rows = await priceItems(this.products, tx, items, [], pricer);
      return rows.map(({ position, baseQuantity, listPrice, discountPercent, priceConditionId, price }) => ({
        position,
        baseQuantity,
        listPrice,
        discountPercent,
        priceConditionId,
        price,
      }));
    });
  }

  /**
   * Inserts the items of an order, priced by `priceItems` with the price
   * conditions of its customer and type, today (an item of `previous` that
   * comes back unchanged keeps its price and discount). 400 when the
   * product doesn't exist or can't be sold in that unit.
   */
  async insertSalesOrderItems(
    tx: Transaction,
    salesOrderId: number,
    { items, customerId, typeId }: Pick<SalesOrderBody, 'items' | 'customerId' | 'typeId'>,
    previous: PricedItem[] = [],
  ) {
    if (!items.length) {
      return;
    }
    const pricer = await this.pricing.pricer({ customerId, attributes: { salesOrderTypeId: typeId } }, tx);
    const rows = await priceItems(this.products, tx, items, previous, pricer);
    await tx.insert(salesOrderItem).values(rows.map((row) => ({ ...row, orderId: salesOrderId })));
  }
}
