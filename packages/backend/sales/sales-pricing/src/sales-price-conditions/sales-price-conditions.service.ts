import { salesOrderTypeSummary, schema, type Database, type Executor } from '@dafne/backend-database-sales';
import { currentLocale, PostgresErrorCode, rethrowPostgresError } from '@dafne/backend-common';
import type { Actor, CrudService } from '@dafne/backend-crud';
import { PriceConditionsService } from '@dafne/backend-pricing';
import {
  msg,
  SALES_PRICE_CONDITION_FILTER_FIELDS,
  type ListSalesPriceConditionsQuery,
  type SalesPriceConditionBody,
  type SalesPriceConditionDetail,
  type SalesPriceConditionsList,
} from '@dafne/contracts';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, desc, eq, ilike, isNull, sql, type Column, type SQL } from 'drizzle-orm';

export const SALES_PRICE_CONDITIONS_DEFAULT_PAGE_SIZE = 20;

const { priceCondition, salesPriceCondition } = schema;

/** Escapes LIKE wildcards so the value is matched literally. */
const escapeLike = (value: string) => value.replace(/[\\%_]/g, '\\$&');

/** The filters' columns, and how their query param becomes the column's value. */
const FILTERS = {
  id: [priceCondition.id, Number],
  name: [priceCondition.name, null],
  active: [priceCondition.active, (value: string) => value === 'true'],
  customerId: [priceCondition.customerId, Number],
  productId: [priceCondition.productId, Number],
  uomKind: [priceCondition.uomKind, String],
  salesOrderTypeId: [salesPriceCondition.salesOrderTypeId, String],
} as const satisfies Record<
  (typeof SALES_PRICE_CONDITION_FILTER_FIELDS)[number],
  readonly [Column, ((value: string) => unknown) | null]
>;

/** The sort fields' columns. */
const SORT_COLUMNS = {
  id: priceCondition.id,
  name: priceCondition.name,
  priority: priceCondition.priority,
  discountPercent: priceCondition.discountPercent,
  validFrom: priceCondition.validFrom,
  validTo: priceCondition.validTo,
  active: priceCondition.active,
  uomKind: priceCondition.uomKind,
  minQuantity: priceCondition.minQuantity,
  createdAt: priceCondition.createdAt,
  updatedAt: priceCondition.updatedAt,
  salesOrderTypeId: salesPriceCondition.salesOrderTypeId,
} as const;

/** A sales order type that doesn't exist: 400. */
const rethrowConstraint = rethrowPostgresError([
  {
    code: PostgresErrorCode.FOREIGN_KEY_VIOLATION,
    constraint: 'sales_price_condition_type_fkey',
    error: () =>
      new BadRequestException([`salesOrderTypeId: ${msg('salesPriceConditions.salesOrderTypeId.notFound')}`]),
  },
]);

/** The core part of a body: what `PriceConditionsService` writes. */
const coreBody = ({ salesOrderTypeId: _type, ...body }: SalesPriceConditionBody) => body;

/**
 * Sales price conditions: core price conditions (`PriceConditionsService`,
 * which runs their hooks and change log) with a `sales_price_condition`
 * row, written in the same transaction. Only conditions with that row are
 * sales ones; the others are listed by /price-conditions.
 */
@Injectable()
export class SalesPriceConditionsService implements CrudService<
  number,
  ListSalesPriceConditionsQuery,
  SalesPriceConditionsList,
  SalesPriceConditionBody,
  SalesPriceConditionDetail
> {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly conditions: PriceConditionsService,
  ) {}

  /**
   * Lists the sales conditions that aren't deleted, paged and sorted
   * (by priority, highest first, by default), filtered by every field given.
   */
  async list(query: ListSalesPriceConditionsQuery = {}): Promise<SalesPriceConditionsList> {
    const {
      limit = SALES_PRICE_CONDITIONS_DEFAULT_PAGE_SIZE,
      offset = 0,
      sortBy = 'priority',
      sortDirection = 'desc',
    } = query;
    const filters = SALES_PRICE_CONDITION_FILTER_FIELDS.flatMap((field) => {
      const value = query[field]?.trim();
      if (!value) {
        return [];
      }
      const [column, exact] = FILTERS[field];
      return [exact ? eq(column, exact(value)) : ilike(column, `%${escapeLike(value)}%`)];
    });
    const where = and(isNull(priceCondition.deletedAt), ...filters) as SQL;
    const direction = sortDirection === 'asc' ? asc : desc;

    const [items, total] = await Promise.all([
      this.db
        .select({
          id: priceCondition.id,
          name: priceCondition.name,
          priority: priceCondition.priority,
          discountPercent: priceCondition.discountPercent,
          validFrom: priceCondition.validFrom,
          validTo: priceCondition.validTo,
          active: priceCondition.active,
          customerId: priceCondition.customerId,
          productId: priceCondition.productId,
          uomKind: priceCondition.uomKind,
          minQuantity: priceCondition.minQuantity,
          minQuantityUomId: priceCondition.minQuantityUomId,
          salesOrderTypeId: salesPriceCondition.salesOrderTypeId,
          createdAt: priceCondition.createdAt,
          updatedAt: priceCondition.updatedAt,
        })
        .from(salesPriceCondition)
        .innerJoin(priceCondition, eq(priceCondition.id, salesPriceCondition.conditionId))
        .where(where)
        .orderBy(direction(SORT_COLUMNS[sortBy]), asc(priceCondition.id))
        .limit(limit)
        .offset(offset),
      this.count(where),
    ]);
    return { items, total, limit, offset };
  }

  /**
   * A sales condition that isn't deleted, with its type (its description in
   * the request's language). Throws 404 otherwise.
   */
  async get(id: number, db: Executor = this.db): Promise<SalesPriceConditionDetail> {
    const row = await db.query.salesPriceCondition.findFirst({
      where: { conditionId: id },
      with: { salesOrderType: salesOrderTypeSummary(currentLocale()) },
    });
    if (!row) {
      throw new NotFoundException(msg('salesPriceConditions.notFound'));
    }
    const condition = await this.conditions.get(id, db).catch((error: unknown) => {
      // Deleted: its sales row stays, but the condition is gone.
      throw error instanceof NotFoundException ? new NotFoundException(msg('salesPriceConditions.notFound')) : error;
    });
    return { ...condition, salesOrderTypeId: row.salesOrderTypeId, salesOrderType: row.salesOrderType };
  }

  /** Creates the core condition and its sales row; `actor` is the creator. */
  async create(body: SalesPriceConditionBody, actor: Actor): Promise<SalesPriceConditionDetail> {
    return this.db
      .transaction(async (tx) => {
        const condition = await this.conditions.create(coreBody(body), actor, { tx });
        await tx
          .insert(salesPriceCondition)
          .values({ conditionId: condition.id, salesOrderTypeId: body.salesOrderTypeId });
        return this.get(condition.id, tx);
      })
      .catch(rethrowConstraint);
  }

  /** Replaces a sales condition's fields; `actor` is the editor. 404 if it isn't one. */
  async update(id: number, body: SalesPriceConditionBody, actor: Actor): Promise<SalesPriceConditionDetail> {
    return this.db
      .transaction(async (tx) => {
        await this.salesOrderTypeOf(id, tx);
        await this.conditions.update(id, coreBody(body), actor, { tx });
        await tx
          .update(salesPriceCondition)
          .set({ salesOrderTypeId: body.salesOrderTypeId })
          .where(eq(salesPriceCondition.conditionId, id));
        return this.get(id, tx);
      })
      .catch(rethrowConstraint);
  }

  /**
   * Deletes a sales condition logically (its core condition: the sales row
   * stays with it). 404 if it isn't one or is already deleted.
   */
  async delete(id: number, actor: Actor): Promise<void> {
    await this.db.transaction(async (tx) => {
      await this.salesOrderTypeOf(id, tx);
      await this.conditions.delete(id, actor, { tx });
    });
  }

  /** The number of sales conditions `where` keeps. */
  private async count(where: SQL): Promise<number> {
    const [{ total }] = await this.db
      .select({ total: sql<number>`count(*)::int` })
      .from(salesPriceCondition)
      .innerJoin(priceCondition, eq(priceCondition.id, salesPriceCondition.conditionId))
      .where(where);
    return total;
  }

  /** The type of a sales condition's row; 404 when the condition has none. */
  private async salesOrderTypeOf(id: number, db: Executor): Promise<string | null> {
    const [row] = await db
      .select({ salesOrderTypeId: salesPriceCondition.salesOrderTypeId })
      .from(salesPriceCondition)
      .where(eq(salesPriceCondition.conditionId, id));
    if (!row) {
      throw new NotFoundException(msg('salesPriceConditions.notFound'));
    }
    return row.salesOrderTypeId;
  }
}
