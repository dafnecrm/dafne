import { ChangelogModule } from '@dafne/backend-changelog';
import { DatabaseModule } from '@dafne/backend-database';
import { FsmModule } from '@dafne/backend-fsm';
import type { QuotationStatus } from '@dafne/contracts';
import { Module } from '@nestjs/common';
import { QuotationStatusChangelog } from '../quotation.changelog.js';
import { QuotationTransition } from '../quotation.transition.js';
import { QUOTATION_EXPIRY_STATE_MACHINE, QuotationsExpiryTask } from './quotations-expiry.task.js';

/**
 * The quotations' scheduled tasks (`@Task` providers): only
 * apps/sales-tasks imports it, next to TasksModule. Its state machine
 * has the one transition they make (sent → expired), with the same
 * transition and change log as QuotationsModule's, and none of its
 * controllers, hooks or modules (sales orders, documents, emails).
 */
@Module({
  imports: [
    DatabaseModule,
    ChangelogModule,
    FsmModule.forFeature<QuotationStatus, number>({
      name: QUOTATION_EXPIRY_STATE_MACHINE,
      transition: QuotationTransition,
      states: { sent: { expired: {} } },
      imports: [ChangelogModule],
      post: [QuotationStatusChangelog],
    }),
  ],
  providers: [QuotationsExpiryTask],
})
export class QuotationsTasksModule {}
