import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EmailTemplateResolver } from './email-templates/email-template-resolver.js';
import { EmailsClient } from './emails.client.js';
import {
  EMAIL_JOB_OPTIONS,
  EMAILS_QUEUE,
  EMAILS_QUEUE_PREFIX,
  redisConnection,
} from './emails.constants.js';
import { EmailsService } from './emails.service.js';
import { EmailsWorker } from './emails.worker.js';

/**
 * The emails' queue (BullMQ, Redis at REDIS_URL) and EmailsClient, to
 * enqueue emails from any backend, with EmailTemplateResolver to pick each
 * event's Resend template (needs the app's DatabaseModule). Its
 * own connection: it doesn't rely on another module's BullModule.forRoot.
 */
@Module({
  imports: [
    BullModule.registerQueueAsync({
      name: EMAILS_QUEUE,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        connection: redisConnection(config.get<string>('REDIS_URL')),
        prefix: EMAILS_QUEUE_PREFIX,
        defaultJobOptions: EMAIL_JOB_OPTIONS,
      }),
    }),
  ],
  providers: [EmailsClient, EmailTemplateResolver],
  exports: [EmailsClient, EmailTemplateResolver, BullModule],
})
export class EmailsClientModule {}

/**
 * The emails' worker: sends what EmailsClient enqueued, with Resend
 * (RESEND_API_KEY). Only apps/sales-tasks imports it.
 */
@Module({
  imports: [EmailsClientModule],
  providers: [EmailsService, EmailsWorker],
  exports: [EmailsClientModule],
})
export class EmailsWorkerModule {}
