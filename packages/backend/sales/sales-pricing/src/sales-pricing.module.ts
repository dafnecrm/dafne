import { PricingModule } from '@dafne/backend-pricing';
import { Module } from '@nestjs/common';
import { SalesOrderTypeDimension } from './sales-order-type.dimension.js';

/**
 * Sales pricing: adds the sales dimensions (the sales order type) to
 * `PricingService`. The documents that price items (quotations, sales
 * orders) import it with PricingModule.
 */
@Module({
  imports: [PricingModule, PricingModule.forFeature(SalesOrderTypeDimension)],
  exports: [PricingModule],
})
export class SalesPricingModule {}
