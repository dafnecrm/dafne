import type { AnyExecutor } from '@dafne/backend-database';
import { schema, type Database } from '@dafne/backend-database-sales';
import type { DimensionVerdict, PricingAttributes, PricingDimension } from '@dafne/backend-pricing';
import { Injectable } from '@nestjs/common';
import { inArray } from 'drizzle-orm';

const { salesPriceCondition } = schema;

/** The sales attributes of a document being priced (`PricingContext.attributes`). */
export interface SalesPricingAttributes {
  salesOrderTypeId?: string | null;
}

/**
 * The sales order type of the price conditions: one with a sales row
 * applies to a document of its type, or of any when it has none; a
 * document without a type (another area's) never gets a sales condition.
 */
@Injectable()
export class SalesOrderTypeDimension implements PricingDimension {
  async evaluate(
    conditionIds: number[],
    attributes: PricingAttributes,
    db: AnyExecutor,
  ): Promise<Map<number, DimensionVerdict>> {
    const { salesOrderTypeId } = attributes as SalesPricingAttributes;
    const rows = await (db as Database)
      .select({
        conditionId: salesPriceCondition.conditionId,
        salesOrderTypeId: salesPriceCondition.salesOrderTypeId,
      })
      .from(salesPriceCondition)
      .where(inArray(salesPriceCondition.conditionId, conditionIds));
    return new Map(
      rows.map((row) => [
        row.conditionId,
        {
          matches:
            salesOrderTypeId !== undefined &&
            (row.salesOrderTypeId === null || row.salesOrderTypeId === salesOrderTypeId),
          specificity: row.salesOrderTypeId === null ? 0 : 1,
        },
      ]),
    );
  }
}
