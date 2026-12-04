import { Module } from '@nestjs/common';
import { AssistantToolsModule } from '@dafne/backend-assistant';
import { CustomersModule } from '@dafne/backend-customers';
import { ProductsModule } from '@dafne/backend-products';
import { QuotationsModule } from '@dafne/backend-quotations';
import { SalesOrdersModule } from '@dafne/backend-sales-orders';
import { SalesOrderTypesModule } from '@dafne/backend-sales-order-types';
import { SalesAssistantToolkit } from './sales-toolkit.js';

/**
 * The assistant's sales tools (orders, quotations), for the agents of the
 * sales app: it imports this next to AssistantModule.
 */
@Module({
  imports: [
    AssistantToolsModule.forFeature(SalesAssistantToolkit, {
      imports: [CustomersModule, ProductsModule, SalesOrdersModule, SalesOrderTypesModule, QuotationsModule],
    }),
  ],
})
export class AssistantSalesModule {}
