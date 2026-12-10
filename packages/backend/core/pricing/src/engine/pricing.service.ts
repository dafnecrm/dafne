import { schema, type Database } from '@dafne/backend-database-core';
import type { AnyExecutor } from '@dafne/backend-database';
import type { ItemPricer } from '@dafne/backend-products';
import { UomConversionsService } from '@dafne/backend-uom';
import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq, gte, isNull, lte, or, sql, type SQL } from 'drizzle-orm';
import type { PricingAttributes, PricingDimension } from './dimension.js';
import { coreSpecificity, selectCondition, type CandidateCondition, type PricingItem } from './select-condition.js';

const { priceCondition, uom } = schema;

/**
 * The dimensions of the app, as `PricingModule.forFeature` adds them: one
 * instance in the app (PricingModule is static), whoever adds to it.
 */
@Injectable()
export class PricingDimensionsRegistry {
  private readonly dimensions: PricingDimension[] = [];

  add(dimension: PricingDimension): void {
    this.dimensions.push(dimension);
  }

  all(): readonly PricingDimension[] {
    return this.dimensions;
  }
}

/** What a document being priced is: its customer, the day, its area's attributes. */
export interface PricingContext {
  customerId: number | null;
  /** The pricing day (YYYY-MM-DD): today's, the database's, when left out. */
  date?: string;
  /** For the areas' dimensions, e.g. `{ salesOrderTypeId }`. */
  attributes?: PricingAttributes;
}

/**
 * Prices the items of documents with the price conditions
 * (docs/pricing.md): `pricer` finds the conditions that may apply to a
 * document, then picks each item's.
 */
@Injectable()
export class PricingService {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly registry: PricingDimensionsRegistry,
    private readonly conversions: UomConversionsService,
  ) {}

  /**
   * The conditions that may apply to a document (active, not deleted, in
   * date, for its customer or any, kept by every dimension), with an
   * `ItemPricer` that picks each item's (`selectCondition`). `db` reads in
   * the caller's transaction.
   */
  async candidates(
    { customerId, date, attributes = {} }: PricingContext,
    db: AnyExecutor = this.db,
  ): Promise<CandidateCondition[]> {
    const day: SQL = date ? sql`${date}::date` : sql`current_date`;
    const rows = await (db as Database)
      .select({
        id: priceCondition.id,
        priority: priceCondition.priority,
        discountPercent: priceCondition.discountPercent,
        validFrom: priceCondition.validFrom,
        validTo: priceCondition.validTo,
        customerId: priceCondition.customerId,
        productId: priceCondition.productId,
        uomKind: priceCondition.uomKind,
        minQuantity: priceCondition.minQuantity,
        minQuantityUomId: priceCondition.minQuantityUomId,
      })
      .from(priceCondition)
      .where(
        and(
          isNull(priceCondition.deletedAt),
          eq(priceCondition.active, true),
          or(isNull(priceCondition.validFrom), lte(priceCondition.validFrom, day)),
          or(isNull(priceCondition.validTo), gte(priceCondition.validTo, day)),
          customerId === null
            ? isNull(priceCondition.customerId)
            : or(isNull(priceCondition.customerId), eq(priceCondition.customerId, customerId)),
        ),
      );
    let candidates = rows.map((row) => ({ ...row, specificity: coreSpecificity(row) }));
    for (const dimension of this.registry.all()) {
      if (candidates.length === 0) {
        break;
      }
      const verdicts = await dimension.evaluate(
        candidates.map((candidate) => candidate.id),
        attributes,
        db,
      );
      candidates = candidates.flatMap((candidate) => {
        const verdict = verdicts.get(candidate.id);
        if (!verdict) {
          return [candidate];
        }
        return verdict.matches ? [{ ...candidate, specificity: candidate.specificity + verdict.specificity }] : [];
      });
    }
    return candidates.map(({ validFrom: _from, validTo: _to, customerId: _customer, ...candidate }) => candidate);
  }

  /**
   * An `ItemPricer` for a document (see `priceItems`): each item gets the
   * discount of the condition `selectCondition` picks, or none.
   */
  async pricer(context: PricingContext, db: AnyExecutor = this.db): Promise<ItemPricer> {
    const candidates = await this.candidates(context, db);
    if (candidates.length === 0) {
      return async () => null;
    }
    // Each base unit's kind and conversions, read once however many items have it.
    const units = new Map<string, Promise<{ kind: string; factors: Map<string, number> }>>();
    const unitOf = (baseUomId: string) => {
      let found = units.get(baseUomId);
      if (!found) {
        found = Promise.all([
          (db as Database).select({ kind: uom.kind }).from(uom).where(eq(uom.id, baseUomId)),
          this.conversions.factorsFrom(baseUomId, db as Database),
        ]).then(([[row], factors]) => ({ kind: row?.kind ?? '', factors }));
        units.set(baseUomId, found);
      }
      return found;
    };
    return async ({ productId, baseUomId, baseQuantity }) => {
      const { kind, factors } = await unitOf(baseUomId);
      const item: PricingItem = {
        productId,
        baseUomId,
        baseUomKind: kind,
        baseQuantity,
        // 1 unit = factor × the base unit.
        quantityIn: (uomId) => {
          if (uomId === baseUomId) {
            return baseQuantity;
          }
          const factor = factors.get(uomId);
          return factor === undefined ? undefined : baseQuantity / factor;
        },
      };
      const chosen = selectCondition(candidates, item);
      return chosen ? { conditionId: chosen.id, discountPercent: chosen.discountPercent } : null;
    };
  }
}
