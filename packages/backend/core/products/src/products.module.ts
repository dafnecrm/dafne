import { CrudHooksModule } from '@dafne/backend-crud';
import { Module } from '@nestjs/common';
import { PermissionsModule } from '@dafne/backend-permissions';
import { UomConversionsModule } from '@dafne/backend-uom';
import { ProductsService } from './products.service.js';
import { ProductsController } from './products.controller.js';
import { ChangelogModule } from '@dafne/backend-changelog';
import type { ProductDetail } from '@dafne/contracts';
import { PRODUCTS_RESOURCE, PRODUCT_CHANGELOG } from './product.changelog.js';

@Module({
  imports: [
    // @Can() on the controller: AbilityGuard and the permissions.
    PermissionsModule,
    // UomConversionsService: the units a product's base unit converts to.
    UomConversionsModule,
    CrudHooksModule,
    ChangelogModule,
    ChangelogModule.forFeature<ProductDetail>(
      PRODUCTS_RESOURCE,
      PRODUCT_CHANGELOG,
    ),
  ],
  controllers: [ProductsController],
  providers: [ProductsService],
  exports: [ProductsService],
})
export class ProductsModule {}
