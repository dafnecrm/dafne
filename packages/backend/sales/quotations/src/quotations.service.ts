import { InjectDrizzle } from '@nestjs/drizzle';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { and, asc, desc, eq, isNull, ilike, type Column, type SQL } from 'drizzle-orm';
import {
  QUOTATION_FILTER_FIELDS,
  type QuotationFilterField,
  type QuotationBody,
  type QuotationDetail,
  type QuotationDetailItem,
  type QuotationStatus,
  type QuotationsList,
  type ListQuotationsQuery,
  type SalesOrderItemBody,
  msg,
} from '@dafne/contracts';
import { currentLocale, PostgresErrorCode, rethrowPostgresError } from '@dafne/backend-common';
import { CrudHooksRegistry, type Actor, type CrudHooks, type CrudService } from '@dafne/backend-crud';
import { InjectStateMachine, StateMachine } from '@dafne/backend-fsm';
import { priceItems, ProductsService, type PricedItem } from '@dafne/backend-products';
import { PricingService } from '@dafne/backend-pricing';
import { ownDataUserId, type SessionUser } from '@dafne/backend-session';
import { QUOTATIONS_RESOURCE } from './quotation.changelog.js';
import { QUOTATION_STATE_MACHINE } from './quotation.transition.js';
import { itemProduct, salesOrderTypeDescription, salesOrderTypeSummary, schema, uomSummary, type Database, seesCustomer, visibleViaCustomer, type Executor, type Transaction } from '@dafne/backend-database-sales';

export const QUOTATIONS_DEFAULT_PAGE_SIZE = 20;

const { quotation, quotationItem, customer, salesOrderType, user } = schema;

/** Escapes LIKE wildcards so the value is matched literally. */
const escapeLike = (value: string) => value.replace(/[\\%_]/g, '\\$&');

/**
 * Filters matched exactly (the id and the keys to other records), with how
 * their query param becomes the column's value; the others contain the text.
 */
const EXACT_FILTERS: Partial<Record<QuotationFilterField, (value: string) => number | string>> = {
  id: Number,
  customerId: Number,
  typeId: String,
  assignedToId: Number,
};

/** Quotations that haven't been deleted. */
const notDeleted = isNull(quotation.deletedAt);

/**
 * The quotations the current user may see (all of them, unless they see
 * only their own: docs/architecture.md, "Data scope").
 */
const scope = () => {
  const me = ownDataUserId();
  return me ? visibleViaCustomer(me, quotation) : undefined;
};

/** The same, for a relational query's `where` (nothing when unscoped). */
const rawScope = () => {
  const me = ownDataUserId();
  return me ? { RAW: (t: typeof quotation) => visibleViaCustomer(me, t) } : {};
};

/** 400 when a user who sees only their own records picks another's customer. */
async function assertCustomer(db: Pick<Database, 'select'>, customerId: number) {
  const me = ownDataUserId();
  if (me && !(await seesCustomer(db, me, customerId))) {
    throw new BadRequestException([`customerId: ${msg('quotations.customerId.notFound')}`]);
  }
}

/** The user's ID, name, email and role, for "created by" / "updated by". */
const userSummary = { columns: { id: true, name: true, email: true, role: true } } as const;

/** An item's product (its base unit and price of today) and unit, their names in `locale`. */
const itemWith = (locale: string) =>
  ({ product: itemProduct(locale), uom: uomSummary(locale) }) as const;

/**
 * Turns the Postgres errors a body can cause into client errors (400): a
 * customer, a type or an item's product that doesn't exist.
 */
const rethrowConstraint = rethrowPostgresError([
  {
    code: PostgresErrorCode.FOREIGN_KEY_VIOLATION,
    constraint: /type_id/,
    error: () => new BadRequestException([`typeId: ${msg('quotations.typeId.notFound')}`]),
  },
  {
    code: PostgresErrorCode.FOREIGN_KEY_VIOLATION,
    constraint: /customer_id/,
    error: () => new BadRequestException([`customerId: ${msg('quotations.customerId.notFound')}`]),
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

/**
 * Quotations: the items of a sales order (priced by `priceItems`), their own
 * statuses. Accepting one creates its sales order (CreateSalesOrderFromQuotation).
 */
@Injectable()
export class QuotationsService
  implements CrudService<number, ListQuotationsQuery, QuotationsList, QuotationBody, QuotationDetail>
{
  /** Runs the writes with the hooks registered on `quotations`. */
  private readonly hooks: CrudHooks<number, QuotationBody, QuotationDetail>;

  constructor(
    @InjectDrizzle() private readonly db: Database,
    @InjectStateMachine(QUOTATION_STATE_MACHINE)
    private readonly stateMachine: StateMachine<QuotationStatus, number>,
    registry: CrudHooksRegistry,
    private readonly products: ProductsService,
    private readonly pricing: PricingService,
  ) {
    this.hooks = registry.for(QUOTATIONS_RESOURCE, { db, load: (id, tx) => this.get(id, tx) });
  }

  /**
   * Lists quotations that aren't deleted, paged and sorted, filtered by
   * every field given (AND, each matching text the field contains).
   */
  async list(query: ListQuotationsQuery = {}): Promise<QuotationsList> {
    const { limit = QUOTATIONS_DEFAULT_PAGE_SIZE, offset = 0, sortBy = 'id', sortDirection = 'desc' } = query;
    const { db } = this;
    const filters = QUOTATION_FILTER_FIELDS.flatMap((field) => {
      const value = query[field]?.trim();
      if (!value) {
        return [];
      }
      const exact = EXACT_FILTERS[field];
      // As a plain Column: eq can't type a union of columns against number | string.
      return [exact ? eq(quotation[field] as Column, exact(value)) : ilike(quotation[field], `%${escapeLike(value)}%`)];
    });
    const where = and(notDeleted, scope(), ...filters) as SQL;
    const direction = sortDirection === 'asc' ? asc : desc;

    const [quotations, total] = await Promise.all([
      db
        .select({
          id: quotation.id,
          status: quotation.status,
          customerId: quotation.customerId,
          typeId: quotation.typeId,
          validUntil: quotation.validUntil,
          assignedToId: quotation.assignedToId,
          createdAt: quotation.createdAt,
          updatedAt: quotation.updatedAt,
          customer: { id: customer.id, name: customer.name },
          type: { id: salesOrderType.id, description: salesOrderTypeDescription(currentLocale())(salesOrderType) },
          itemsCount: db.$count(quotationItem, eq(quotationItem.quotationId, quotation.id)),
          assignedTo: { name: user.name, role: user.role, email: user.email, id: user.id }
        })
        .from(quotation)
        .innerJoin(customer, eq(customer.id, quotation.customerId))
        .innerJoin(salesOrderType, eq(salesOrderType.id, quotation.typeId))
        .leftJoin(user, eq(user.id, quotation.assignedToId))
        .where(where)
        .orderBy(direction(quotation[sortBy]), asc(quotation.id))
        .limit(limit)
        .offset(offset),
      db.$count(quotation, where),
    ]);

    return { items: quotations, total, limit, offset };
  }

  /**
   * One quotation that isn't deleted, with its items, who created and last
   * updated it, its sales order once accepted, and the statuses it can
   * move to. Throws 404 otherwise.
   */
  async get(id: number, db: Executor = this.db): Promise<QuotationDetail> {
    const locale = currentLocale();
    const found = await db.query.quotation.findFirst({
      columns: { createdById: false, updatedById: false },
      where: { id, deletedAt: { isNull: true }, ...rawScope() },
      with: {
        createdBy: userSummary,
        updatedBy: userSummary,
        customer: { columns: { id: true, name: true } },
        type: salesOrderTypeSummary(locale),
        items: { columns: { quotationId: false }, with: itemWith(locale), orderBy: { position: 'asc' } },
        salesOrder: { columns: { id: true, status: true }, where: { deletedAt: { isNull: true } } },
        assignedTo: userSummary
      },
    });

    if (!found) {
      throw new NotFoundException(msg('quotations.notFound'));
    }

    return { ...found, salesOrder: found.salesOrder ?? null, nextStatuses: this.nextStatuses(found.status) };
  }

  /**
   * The item at `position` of a quotation that isn't deleted, with all its
   * columns and its product. Throws 404 otherwise.
   */
  async getQuotationItem(quotationId: number, position: number): Promise<QuotationDetailItem> {
    const found = await this.db.query.quotationItem.findFirst({
      where: { quotationId, position, quotation: { deletedAt: { isNull: true }, ...rawScope() } },
      columns: { quotationId: false },
      with: itemWith(currentLocale()),
    });
    if (!found) {
      throw new NotFoundException(msg('quotations.items.notFound'));
    }
    return found;
  }

  /** Creates a quotation; `actor` is the creator. */
  async create(body: QuotationBody, actor: Actor): Promise<QuotationDetail> {
    // One instant for both: createdAt and updatedAt start equal.
    const now = new Date();
    return this.hooks
      .create({ body, actor }, async ({ tx, body }) => {
        await assertCustomer(tx, body.customerId);
        // Born in draft: another status goes through the state machine.
        const [{ id }] = await tx
          .insert(quotation)
          .values({
            notes: body.notes,
            customerId: body.customerId,
            typeId: body.typeId,
            validUntil: body.validUntil,
            assignedToId: body.assignedToId,
            createdAt: now,
            updatedAt: now,
            createdById: actor.id,
            updatedById: actor.id,
          })
          .returning({ id: quotation.id });

        await this.insertQuotationItems(tx, id, body);

        // After the items: the guards see the quotation as saved.
        if (body.status && body.status !== 'draft') {
          await this.stateMachine.transition(id, body.status, { tx, user: actor });
        }
        return id;
      })
      .catch(rethrowConstraint);
  }

  /**
   * Replaces a quotation's fields; `actor` is the editor. Unchanged items
   * keep their price, unless `reprice`: then every item is priced anew from
   * its product's price. Throws 404 if the quotation doesn't exist or is
   * deleted.
   */
  async update(
    id: number,
    body: QuotationBody,
    actor: Actor,
    { reprice = false }: { reprice?: boolean } = {},
  ): Promise<QuotationDetail> {
    return this.hooks
      .update({ id, body, actor }, async ({ tx, body }) => {
        await assertCustomer(tx, body.customerId);
        const result = await tx
          .update(quotation)
          .set({
            notes: body.notes,
            customerId: body.customerId,
            typeId: body.typeId,
            validUntil: body.validUntil,
            assignedToId: body.assignedToId,
            updatedById: actor.id,
            // The time of this change.
            updatedAt: new Date(),
          })
          .where(and(eq(quotation.id, id), notDeleted, scope()));

        if (result.rowCount === 0) {
          throw new NotFoundException(msg('quotations.notFound'));
        }

        // The items are written again: unchanged ones keep their price, but
        // when repricing (no previous items, so none is kept).
        const previous = reprice
          ? []
          : await tx
              .select({
                position: quotationItem.position,
                productId: quotationItem.productId,
                uomId: quotationItem.uomId,
                quantity: quotationItem.quantity,
                price: quotationItem.price,
                listPrice: quotationItem.listPrice,
                discountPercent: quotationItem.discountPercent,
                priceConditionId: quotationItem.priceConditionId,
              })
              .from(quotationItem)
              .where(eq(quotationItem.quotationId, id));
        await tx.delete(quotationItem).where(eq(quotationItem.quotationId, id));
        await this.insertQuotationItems(tx, id, body, previous);

        // After the items: the guards see the quotation as saved.
        if (body.status) {
          await this.stateMachine.transition(id, body.status, { tx, user: actor });
        }
      })
      .catch(rethrowConstraint);
  }

  /**
   * Deletes a quotation logically: sets deletedAt, so it disappears from
   * the API but stays in the database. Throws 404 if already deleted.
   */
  async delete(id: number, actor: Actor): Promise<void> {
    await this.hooks.delete({ id, actor }, async ({ tx }) => {
      const now = new Date();
      const result = await tx
        .update(quotation)
        .set({ deletedAt: now, updatedAt: now, updatedById: actor.id })
        .where(and(eq(quotation.id, id), notDeleted, scope()));
      if (result.rowCount === 0) {
        throw new NotFoundException(msg('quotations.notFound'));
      }
    });
  }

  /**
   * Moves a quotation to `status` through its state machine; `user` is the
   * editor. `accepted` also creates its sales order. Throws 404 if it
   * doesn't exist or is deleted, 400 if the status can't follow the current
   * one, 403 if a guard says no.
   */
  async changeQuotationStatus(id: number, status: QuotationStatus, user: SessionUser): Promise<QuotationDetail> {
    // 404 outside the user's scope: the state machine reads by id only.
    await this.get(id);
    await this.stateMachine.transition(id, status, { user });
    return this.get(id);
  }

  /** The statuses a quotation in `status` can move to (see QUOTATION_STATES). */
  nextStatuses(status: QuotationStatus): QuotationStatus[] {
    return this.stateMachine.nextStatuses(status);
  }

  /**
   * Inserts the items of a quotation, priced as a sales order's
   * (`priceItems`, with the price conditions of its customer and type).
   */
  async insertQuotationItems(
    tx: Transaction,
    quotationId: number,
    { items, customerId, typeId }: Pick<QuotationBody, 'items' | 'customerId' | 'typeId'>,
    previous: PricedItem[] = [],
  ) {
    if (!items.length) {
      return;
    }
    const pricer = await this.pricing.pricer({ customerId, attributes: { salesOrderTypeId: typeId } }, tx);
    const rows = await priceItems(this.products, tx, items, previous, pricer);
    await tx.insert(quotationItem).values(rows.map((row) => ({ ...row, quotationId })));
  }
}
