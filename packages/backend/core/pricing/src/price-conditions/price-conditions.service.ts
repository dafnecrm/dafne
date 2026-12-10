import {
  productName,
  schema,
  uomSummary,
  type Database,
  type Executor,
} from '@dafne/backend-database-core';
import { InjectDrizzle } from '@nestjs/drizzle';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { currentLocale, PostgresErrorCode, rethrowPostgresError } from '@dafne/backend-common';
import type { AnyTransaction } from '@dafne/backend-database';

import {
  and,
  asc,
  desc,
  eq,
  isNull,
  ilike,
  type Column,
  type SQL,
} from 'drizzle-orm';
import {
  PRICE_CONDITION_FILTER_FIELDS,
  type PriceConditionFilterField,
  type PriceConditionBody,
  type PriceConditionDetail,
  type PriceConditionsList,
  type ListPriceConditionsQuery,
  msg,
} from '@dafne/contracts';
import {
  CrudHooksRegistry,
  type Actor,
  type CrudHooks,
  type CrudService,
} from '@dafne/backend-crud';
import { PRICE_CONDITIONS_RESOURCE } from './price-condition.changelog.js';

export const PRICE_CONDITIONS_DEFAULT_PAGE_SIZE = 20;

const { priceCondition, product, uom } = schema;

/** How an area writes a price condition in its own transaction. */
export interface PriceConditionWriteOptions {
  tx?: AnyTransaction;
}

/**
 * Turns the Postgres errors a body can cause into client errors (400): a
 * customer, a product or a unit that doesn't exist.
 */
const rethrowConstraint = rethrowPostgresError([
  {
    code: PostgresErrorCode.FOREIGN_KEY_VIOLATION,
    constraint: /customer_id/,
    error: () => new BadRequestException([`customerId: ${msg('customers.notFound')}`]),
  },
  {
    code: PostgresErrorCode.FOREIGN_KEY_VIOLATION,
    constraint: /product_id/,
    error: () => new BadRequestException([`productId: ${msg('products.notFound')}`]),
  },
  {
    code: PostgresErrorCode.FOREIGN_KEY_VIOLATION,
    constraint: /min_quantity_uom_id/,
    error: () =>
      new BadRequestException([`minQuantityUomId: ${msg('priceConditions.minQuantityUomId.notFound')}`]),
  },
]);

/** Escapes LIKE wildcards so the value is matched literally. */
const escapeLike = (value: string) => value.replace(/[\\%_]/g, '\\$&');

/**
 * Filters matched exactly (the id and the keys to other records), with how
 * their query param becomes the column's value; the others contain the text.
 */
const EXACT_FILTERS: Partial<
  Record<PriceConditionFilterField, (value: string) => number | string>
> = {
  id: Number,
  customerId: Number,
  productId: Number,
  minQuantityUomId: String,
};

/** Price conditions that haven't been deleted. */
const notDeleted = isNull(priceCondition.deletedAt);

/** The user's ID, name, email and role, for "created by" / "updated by". */
const userSummary = {
  columns: { id: true, name: true, email: true, role: true },
} as const;

@Injectable()
export class PriceConditionsService implements CrudService<
  number,
  ListPriceConditionsQuery,
  PriceConditionsList,
  PriceConditionBody,
  PriceConditionDetail
> {
  /** Runs the writes with the hooks registered on `price-conditions`. */
  private readonly hooks: CrudHooks<
    number,
    PriceConditionBody,
    PriceConditionDetail
  >;

  constructor(
    @InjectDrizzle() private readonly db: Database,
    registry: CrudHooksRegistry,
  ) {
    this.hooks = registry.for(PRICE_CONDITIONS_RESOURCE, {
      db,
      load: (id, tx) => this.get(id, tx),
    });
  }

  /**
   * Lists price conditions that aren't deleted, paged and sorted, filtered by
   * every field given (AND, each matching text the field contains).
   */
  async list(
    query: ListPriceConditionsQuery = {},
  ): Promise<PriceConditionsList> {
    const {
      limit = PRICE_CONDITIONS_DEFAULT_PAGE_SIZE,
      offset = 0,
      sortBy = 'id',
      sortDirection = 'desc',
    } = query;
    const { db } = this;
    const filters = PRICE_CONDITION_FILTER_FIELDS.flatMap((field) => {
      const value = query[field]?.trim();
      if (!value) {
        return [];
      }
      const exact = EXACT_FILTERS[field];
      // As a plain Column: eq can't type a union of columns against number | string.
      return [
        exact
          ? eq(priceCondition[field] as Column, exact(value))
          : ilike(priceCondition[field], `%${escapeLike(value)}%`),
      ];
    });
    const where = and(notDeleted, ...filters) as SQL;
    const direction = sortDirection === 'asc' ? asc : desc;

    const [priceConditions, total] = await Promise.all([
      db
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
          createdAt: priceCondition.createdAt,
          updatedAt: priceCondition.updatedAt,
        })
        .from(priceCondition)
        .where(where)
        .orderBy(direction(priceCondition[sortBy]), asc(priceCondition.id))
        .limit(limit)
        .offset(offset),
      db.$count(priceCondition, where),
    ]);

    return { items: priceConditions, total, limit, offset };
  }

  /**
   * One price condition that isn't deleted, with who created and last
   * updated it, and its customer, product and unit (names in the request's
   * language). Throws 404 otherwise.
   */
  async get(id: number, db: Executor = this.db): Promise<PriceConditionDetail> {
    const locale = currentLocale();
    const found = await db.query.priceCondition.findFirst({
      where: { id, deletedAt: { isNull: true } },
      columns: { createdById: false, updatedById: false },
      with: {
        createdBy: userSummary,
        updatedBy: userSummary,
        customer: { columns: { id: true, name: true } },
        product: { columns: { id: true }, extras: { name: productName(locale) } },
        minQuantityUom: uomSummary(locale),
      },
    });
    if (!found) {
      throw new NotFoundException(msg('priceConditions.notFound'));
    }
    return found;
  }

  /**
   * Creates a price condition; `actor` is the creator. Runs the hooks registered on
   * `price-conditions` (CrudHooksModule.forFeature), in one transaction.
   */
  async create(
    body: PriceConditionBody,
    actor: Actor,
    { tx: outer }: PriceConditionWriteOptions = {},
  ): Promise<PriceConditionDetail> {
    // One instant for both: createdAt and updatedAt start equal.
    const now = new Date();
    return this.hooks
      .create({ body, actor, tx: outer }, async ({ tx, body: input }) => {
      const body = await this.checkKinds(input, tx);
      // The id is serial: the database picks it.
      const [{ id }] = await tx
        .insert(priceCondition)
        .values({
          name: body.name,
          priority: body.priority,
          discountPercent: body.discountPercent,
          validFrom: body.validFrom,
          validTo: body.validTo,
          active: body.active,
          customerId: body.customerId,
          productId: body.productId,
          uomKind: body.uomKind,
          minQuantity: body.minQuantity,
          minQuantityUomId: body.minQuantityUomId,
          createdAt: now,
          updatedAt: now,
          createdById: actor.id,
          updatedById: actor.id,
        })
        .returning({ id: priceCondition.id });
      return id;
    })
      .catch(rethrowConstraint);
  }

  /**
   * Replaces a price condition's fields; `actor` is the editor. Throws 404
   * if the price condition doesn't exist or is deleted.
   */
  async update(
    id: number,
    body: PriceConditionBody,
    actor: Actor,
    { tx: outer }: PriceConditionWriteOptions = {},
  ): Promise<PriceConditionDetail> {
    return this.hooks
      .update({ id, body, actor, tx: outer }, async ({ tx, body: input }) => {
      const body = await this.checkKinds(input, tx);
      const result = await tx
        .update(priceCondition)
        .set({
          name: body.name,
          priority: body.priority,
          discountPercent: body.discountPercent,
          validFrom: body.validFrom,
          validTo: body.validTo,
          active: body.active,
          customerId: body.customerId,
          productId: body.productId,
          uomKind: body.uomKind,
          minQuantity: body.minQuantity,
          minQuantityUomId: body.minQuantityUomId,
          updatedById: actor.id,
          // The time of this change.
          updatedAt: new Date(),
        })
        .where(and(eq(priceCondition.id, id), notDeleted));
      if (result.rowCount === 0) {
        throw new NotFoundException(msg('priceConditions.notFound'));
      }
    })
      .catch(rethrowConstraint);
  }

  /**
   * Deletes a price condition logically: sets deletedAt, so it disappears
   * from the API but stays in the database. Throws 404 if already deleted.
   */
  async delete(
    id: number,
    actor: Actor,
    { tx: outer }: PriceConditionWriteOptions = {},
  ): Promise<void> {
    await this.hooks.delete({ id, actor, tx: outer }, async ({ tx }) => {
      const now = new Date();
      const result = await tx
        .update(priceCondition)
        .set({ deletedAt: now, updatedAt: now, updatedById: actor.id })
        .where(and(eq(priceCondition.id, id), notDeleted));
      if (result.rowCount === 0) {
        throw new NotFoundException(msg('priceConditions.notFound'));
      }
    });
  }

  /**
   * The body with `uomKind` checked against the units: the quantity's unit
   * must be of that kind (it gives the kind when left out), and so must
   * the product's base unit. 400 otherwise.
   */
  private async checkKinds(body: PriceConditionBody, db: Executor): Promise<PriceConditionBody> {
    let uomKind = body.uomKind;
    if (body.minQuantityUomId) {
      const [unit] = await db
        .select({ kind: uom.kind })
        .from(uom)
        .where(and(eq(uom.id, body.minQuantityUomId), isNull(uom.deletedAt)));
      if (!unit) {
        throw new BadRequestException([
          `minQuantityUomId: ${msg('priceConditions.minQuantityUomId.notFound')}`,
        ]);
      }
      if (uomKind && uomKind !== unit.kind) {
        throw new BadRequestException([`minQuantityUomId: ${msg('priceConditions.uomKind.mismatch')}`]);
      }
      uomKind = unit.kind;
    }
    if (body.productId && uomKind) {
      const [found] = await db
        .select({ kind: uom.kind })
        .from(product)
        .innerJoin(uom, eq(uom.id, product.uomId))
        .where(eq(product.id, body.productId));
      if (found && found.kind !== uomKind) {
        throw new BadRequestException([`productId: ${msg('priceConditions.productId.kindMismatch')}`]);
      }
    }
    return { ...body, uomKind };
  }
}
