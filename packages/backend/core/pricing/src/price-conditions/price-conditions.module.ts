import { CrudHooksModule } from '@dafne/backend-crud';
import { Module } from '@nestjs/common';
import { PermissionsModule } from '@dafne/backend-permissions';
import { PriceConditionsService } from './price-conditions.service.js';
import { PriceConditionsController } from './price-conditions.controller.js';
import { ChangelogModule } from '@dafne/backend-changelog';
import type { PriceConditionDetail } from '@dafne/contracts';
import {
  PRICE_CONDITIONS_RESOURCE,
  PRICE_CONDITION_CHANGELOG,
} from './price-condition.changelog.js';

@Module({
  imports: [
    // @Can() on the controller: AbilityGuard and the permissions.
    PermissionsModule,
    CrudHooksModule,
    ChangelogModule,
    ChangelogModule.forFeature<PriceConditionDetail>(
      PRICE_CONDITIONS_RESOURCE,
      PRICE_CONDITION_CHANGELOG,
    ),
  ],
  controllers: [PriceConditionsController],
  providers: [PriceConditionsService],
  exports: [PriceConditionsService],
})
export class PriceConditionsModule {}
