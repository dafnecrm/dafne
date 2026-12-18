import { Logger, Module } from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { CacheModule, type CacheModuleOptions } from '@nestjs/cache-manager';
import { createKeyv } from '@keyv/redis';
import { ApiController } from './api.controller.js';
import { ApiService } from './api.service.js';
import { ConfigModule, ConfigService } from '@nestjs/config';
import {
  I18nExceptionFilter,
  LocaleInterceptor,
  PostgresErrorInterceptor,
} from '@dafne/backend-common';
import { DatabaseModule } from '@dafne/backend-database';
import { relations } from '@dafne/backend-database-sales';
import { CustomersModule, PaymentTermsModule } from '@dafne/backend-customers';
import { ActivitiesModule } from '@dafne/backend-activities';
import { GeoModule } from '@dafne/backend-geo';
import { ProductsModule } from '@dafne/backend-products';
import { CurrentUserInterceptor, SessionModule } from '@dafne/backend-session';
import { SalesOrdersModule } from '@dafne/backend-sales-orders';
import { SalesOrderTypesModule } from '@dafne/backend-sales-order-types';
import { AssistantModule, AssistantProvidersModule, AssistantModelsModule, AssistantAgentsModule } from '@dafne/backend-assistant';
import { AssistantSalesModule } from '@dafne/backend-assistant-sales';
import { UomsModule, UomConversionsModule } from '@dafne/backend-uom';
import { PermissionsModule } from '@dafne/backend-permissions';
import { DocumentsModule } from '@dafne/backend-documents';
import { LoggerModule } from '@dafne/backend-logger';
import { TasksClientModule } from '@dafne/backend-tasks';
import { InvoicesModule } from '@dafne/backend-invoices';
import { DashboardModule } from '@dafne/backend-dashboard';
import { EmailTemplatesModule } from '@dafne/backend-notifications';
import { QuotationsModule } from '@dafne/backend-quotations';
import { PricingModule, PriceConditionsModule } from '@dafne/backend-pricing';
import { SalesPricingModule, SalesPriceConditionsModule } from '@dafne/backend-sales-pricing';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: ['.env'] }),
    // pino: request lines and every Nest Logger, configured by LOG_*.
    LoggerModule.forRoot({ app: 'sales' }),
    // Shared cache (CACHE_MANAGER): Redis at REDIS_URL, or memory without it.
    CacheModule.registerAsync({
      isGlobal: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService): CacheModuleOptions => {
        const ttl = 10 * 60 * 1000;
        const url = config.get<string>('REDIS_URL');
        if (!url) {
          return { ttl };
        }
        const redis = createKeyv(url, { namespace: 'dafne' });
        // Without a listener, a Redis error would crash the process.
        redis.on('error', (error: unknown) =>
          new Logger('Cache').warn(`Redis: ${String(error)}`),
        );
        return { ttl, stores: [redis] };
      },
    }),
    // The sales, core and auth tables, with their relations.
    DatabaseModule.forRoot({ relations }),
    CustomersModule,
    ActivitiesModule,
    GeoModule,
    ProductsModule,
    // The users of the sales app (app_access: sales), signed in on apps/auth/api.
    SessionModule.forRoot({ app: 'sales' }),
    SalesOrdersModule,
    SalesOrderTypesModule,
    AssistantModule,
    // The assistant's sales tools (orders, quotations).
    AssistantSalesModule,
    AssistantProvidersModule,
    AssistantModelsModule,
    AssistantAgentsModule,
    UomsModule,
    UomConversionsModule,
    PermissionsModule,
    QuotationsModule,
    DocumentsModule,
    // TasksClient: starts the scheduled tasks of apps/sales/tasks (queue at REDIS_URL).
    TasksClientModule,
    InvoicesModule,
    PaymentTermsModule,
    DashboardModule,
    EmailTemplatesModule,
    PricingModule,
    PriceConditionsModule,
    SalesPricingModule,
    SalesPriceConditionsModule,
  ],
  controllers: [ApiController],
  providers: [
    ApiService,
    // Errors in the request's language (Accept-Language).
    { provide: APP_FILTER, useClass: I18nExceptionFilter },
    // Constraint errors no service handled: a 409 or 400, not a 500.
    // Labels (product names…) in the request's language (Accept-Language).
    { provide: APP_INTERCEPTOR, useClass: LocaleInterceptor },
    // The signed-in user, for the sales records' data scope (currentUser()).
    { provide: APP_INTERCEPTOR, useClass: CurrentUserInterceptor },
    { provide: APP_INTERCEPTOR, useClass: PostgresErrorInterceptor },
  ],
})
export class SalesApiModule {}
