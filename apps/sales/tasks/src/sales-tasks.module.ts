import { Module } from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import {
  I18nExceptionFilter,
  LocaleInterceptor,
  PostgresErrorInterceptor,
} from '@dafne/backend-common';
import { DatabaseModule } from '@dafne/backend-database';
import { relations } from '@dafne/backend-database-sales';
import { LoggerModule } from '@dafne/backend-logger';
import { SessionModule } from '@dafne/backend-session';
import { TasksModule } from '@dafne/backend-tasks';
import { EmailsWorkerModule } from '@dafne/backend-notifications';
import { ActivitiesTasksModule } from '@dafne/backend-activities/tasks';
import { QuotationsTasksModule } from '@dafne/backend-quotations/tasks';
import { NotificationsTasksModule } from '@dafne/backend-notifications/tasks';
import { SalesTasksController } from './sales-tasks.controller.js';

/**
 * The sales app's scheduled tasks: the BullMQ worker that runs them (Redis
 * at REDIS_URL), their schedules, and the admins' API (/tasks). Tasks are
 * the `@Task` providers of the modules imported here.
 */
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: ['.env'] }),
    // pino: request lines and every Nest Logger, configured by LOG_*.
    LoggerModule.forRoot({ app: 'sales-tasks' }),
    // The sales, core and auth tables, with their relations.
    DatabaseModule.forRoot({ relations }),
    // The admins of the sales app (app_access: sales), signed in on apps/auth/api.
    SessionModule.forRoot({ app: 'sales' }),
    TasksModule,
    // The feature libs' tasks (their ./tasks entry: no controllers).
    ActivitiesTasksModule,
    QuotationsTasksModule,
    NotificationsTasksModule,
    // Sends the emails the tasks and sales-api enqueue (Resend, RESEND_API_KEY).
    EmailsWorkerModule,
  ],
  controllers: [SalesTasksController],
  providers: [
    // Errors in the request's language (Accept-Language).
    { provide: APP_FILTER, useClass: I18nExceptionFilter },
    // Constraint errors no service handled: a 409 or 400, not a 500.
    // Labels (product names…) in the request's language (Accept-Language).
    { provide: APP_INTERCEPTOR, useClass: LocaleInterceptor },
    { provide: APP_INTERCEPTOR, useClass: PostgresErrorInterceptor },
  ],
})
export class SalesTasksModule {}
