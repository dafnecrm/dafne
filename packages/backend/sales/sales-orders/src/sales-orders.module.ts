import { ChangelogModule } from '@dafne/backend-changelog';
import { CrudHooksModule } from '@dafne/backend-crud';
import { FsmModule } from '@dafne/backend-fsm';
import type { SalesOrderDetail, SalesOrderStatus } from '@dafne/contracts';
import { Module } from '@nestjs/common';
import { SalesPricingModule } from '@dafne/backend-sales-pricing';
import { PermissionsModule } from '@dafne/backend-permissions';
import { ProductsModule, PRODUCTS_RESOURCE } from '@dafne/backend-products';
import { SalesOrdersService } from './sales-orders.service.js';
import { SalesOrdersController } from './sales-orders.controller.js';
import { SalesOrderTransition } from './sales-order.transition.js';
import { SALES_ORDER_STATE_MACHINE, SALES_ORDER_STATES } from './sales-order.states.js';
import { SALES_ORDER_CHANGELOG, SALES_ORDERS_RESOURCE, SalesOrderStatusChangelog } from './sales-order.changelog.js';
import { SalesOrderIsDraftHook } from './sales-order.hooks.js';
import { ProductNotUsedHook } from './product-not-used.crud-hook.js';
import { DocumentsModule } from '@dafne/backend-documents';
import { SalesOrderDocumentSource } from './sales-order.document.ts';
import { CustomersModule } from '@dafne/backend-customers';
import { InvoicesModule } from '@dafne/backend-invoices';

@Module({
  imports: [
    // @Can() on the controller: AbilityGuard and the permissions.
    PermissionsModule,
    // ProductsService: the units an item's product is sold in.
    ProductsModule,
    // PricingService, with the sales dimensions: the items' discounts.
    SalesPricingModule,
    CrudHooksModule,
    CrudHooksModule.forFeature(SALES_ORDERS_RESOURCE, {
      update: {
        pre: [SalesOrderIsDraftHook],
      },
    }),
    // A product in an order's items can't be deleted (products is core's).
    CrudHooksModule.forFeature(PRODUCTS_RESOURCE, {
      delete: {
        pre: [ProductNotUsedHook],
      },
    }),
    // The change log: the CRUD writes, and (below) every status change.
    ChangelogModule,
    ChangelogModule.forFeature<SalesOrderDetail>(SALES_ORDERS_RESOURCE, SALES_ORDER_CHANGELOG),
    FsmModule.forFeature<SalesOrderStatus, number>({
      name: SALES_ORDER_STATE_MACHINE,
      transition: SalesOrderTransition,
      states: SALES_ORDER_STATES,
      // InvoicesService: completing an order creates its invoice (CreateInvoiceFromSalesOrder).
      imports: [ChangelogModule, InvoicesModule],
      post: [SalesOrderStatusChangelog],
    }),
    DocumentsModule,
    CustomersModule
  ],
  controllers: [SalesOrdersController],
  providers: [SalesOrdersService, SalesOrderDocumentSource],
  exports: [SalesOrdersService],
})
export class SalesOrdersModule {}
