import { CrudHooksModule } from '@dafne/backend-crud';
import { DatabaseModule } from '@dafne/backend-database';
import { Module } from '@nestjs/common';
import { PaymentTermsService } from './payment-terms.service.js';
import { PaymentTermsController } from './payment-terms.controller.js';
import { ChangelogModule } from '@dafne/backend-changelog';
import type { PaymentTermDetail } from '@dafne/contracts';
import {
  PAYMENT_TERMS_RESOURCE,
  PAYMENT_TERM_CHANGELOG,
} from './payment-term.changelog.js';

@Module({
  imports: [
    DatabaseModule,
    CrudHooksModule,
    ChangelogModule,
    ChangelogModule.forFeature<PaymentTermDetail>(
      PAYMENT_TERMS_RESOURCE,
      PAYMENT_TERM_CHANGELOG,
    ),
  ],
  controllers: [PaymentTermsController],
  providers: [PaymentTermsService],
  exports: [PaymentTermsService],
})
export class PaymentTermsModule {}
