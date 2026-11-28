import { CrudHooksModule } from '@dafne/backend-crud';
import { DatabaseModule } from '@dafne/backend-database';
import { Module } from '@nestjs/common';
import { InvoicesService } from './invoices.service.js';
import { InvoicesController } from './invoices.controller.js';
import { ChangelogModule } from '@dafne/backend-changelog';
import type { InvoiceDetail, InvoiceStatus } from '@dafne/contracts';
import {
  INVOICES_RESOURCE,
  INVOICE_CHANGELOG,
  InvoiceStatusChangelog,
} from './invoice.changelog.js';
import { FsmModule } from '@dafne/backend-fsm';
import { INVOICE_STATE_MACHINE, INVOICE_STATES } from './invoice.states.js';
import { InvoiceTransition } from './invoice.transition.js';
import { ProductsModule } from '@dafne/backend-products';

@Module({
  imports: [
    DatabaseModule,
    // ProductsService: the units an item's product is sold in (priceItems).
    ProductsModule,
    CrudHooksModule,
    ChangelogModule,
    ChangelogModule.forFeature<InvoiceDetail>(
      INVOICES_RESOURCE,
      INVOICE_CHANGELOG,
    ),
    FsmModule.forFeature<InvoiceStatus, number>({
      name: INVOICE_STATE_MACHINE,
      transition: InvoiceTransition,
      states: INVOICE_STATES,
      imports: [ChangelogModule],
      post: [InvoiceStatusChangelog],
    }),
  ],
  controllers: [InvoicesController],
  providers: [InvoicesService],
  exports: [InvoicesService],
})
export class InvoicesModule {}
