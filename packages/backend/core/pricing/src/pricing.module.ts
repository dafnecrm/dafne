import { CrudHooksModule } from '@dafne/backend-crud';
import { UomConversionsModule } from '@dafne/backend-uom';
import { Module, type DynamicModule, type ModuleMetadata, type Type } from '@nestjs/common';
import type { PricingDimension } from './engine/dimension.js';
import { PricingDimensionsRegistry, PricingService } from './engine/pricing.service.js';
import { PriceConditionsModule } from './price-conditions/price-conditions.module.js';

export interface PricingFeatureOptions {
  /** Modules whose exported providers the dimension needs. */
  imports?: ModuleMetadata['imports'];
}

/** The module `forFeature` returns. */
@Module({})
class PricingFeatureModule {}

/** Makes each `forFeature` registration's provider token unique. */
let registrations = 0;

/**
 * Pricing: the price conditions (core's dimensions) and `PricingService`,
 * which prices documents' items with them. An area adds its dimensions
 * with `PricingModule.forFeature(SalesOrderTypeDimension)`.
 */
@Module({
  imports: [CrudHooksModule, UomConversionsModule, PriceConditionsModule],
  providers: [PricingDimensionsRegistry, PricingService],
  exports: [PricingDimensionsRegistry, PricingService, PriceConditionsModule],
})
export class PricingModule {
  static forFeature(dimension: Type<PricingDimension>, options: PricingFeatureOptions = {}): DynamicModule {
    registrations += 1;
    return {
      module: PricingFeatureModule,
      imports: [PricingModule, ...(options.imports ?? [])],
      providers: [
        dimension,
        {
          provide: `dafne:pricing-dimension:${dimension.name}:${registrations}`,
          inject: [PricingDimensionsRegistry, dimension],
          useFactory: (registry: PricingDimensionsRegistry, instance: PricingDimension) => {
            registry.add(instance);
            return dimension.name;
          },
        },
      ],
    };
  }
}
