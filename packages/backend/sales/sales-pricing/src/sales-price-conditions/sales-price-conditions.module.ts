import { Module } from '@nestjs/common';
import { PermissionsModule } from '@dafne/backend-permissions';
import { PriceConditionsModule } from '@dafne/backend-pricing';
import { SalesPriceConditionsService } from './sales-price-conditions.service.js';
import { SalesPriceConditionsController } from './sales-price-conditions.controller.js';

@Module({
  imports: [
    // @Can() on the controller: AbilityGuard and the permissions.
    PermissionsModule,
    // Writes the core condition (its hooks and change log run there).
    PriceConditionsModule,
  ],
  controllers: [SalesPriceConditionsController],
  providers: [SalesPriceConditionsService],
  exports: [SalesPriceConditionsService],
})
export class SalesPriceConditionsModule {}
