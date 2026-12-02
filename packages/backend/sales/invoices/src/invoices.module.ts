import { CrudHooksModule } from '@dafne/backend-crud';
import { DatabaseModule } from '@dafne/backend-database';
import { Module } from '@nestjs/common';
import { InvoicesService } from './invoices.service.js';
import { InvoicesController } from './invoices.controller.js';
import { ChangelogModule } from '@dafne/backend-changelog';
import type { InvoiceDetail, InvoiceStatus } from '@dafne/contracts';
import { INVOICES_RESOURCE, INVOICE_CHANGELOG, InvoiceStatusChangelog } from './invoice.changelog.js';
import { FsmModule } from '@dafne/backend-fsm';
import { INVOICE_STATE_MACHINE, INVOICE_STATES } from './invoice.states.js';
import { InvoiceTransition } from './invoice.transition.js';
import { ProductsModule } from '@dafne/backend-products';
import { DocumentsModule } from '@dafne/backend-documents';
import { InvoiceDocumentSource } from './invoice.document.ts';
import { CustomersModule } from '@dafne/backend-customers';
import { EmailsClientModule } from '@dafne/backend-notifications';

@Module({
  imports: [
    DatabaseModule,
    // ProductsService: the units an item's product is sold in (priceItems).
    ProductsModule,
    CrudHooksModule,
    ChangelogModule,
    ChangelogModule.forFeature<InvoiceDetail>(INVOICES_RESOURCE, INVOICE_CHANGELOG),
    FsmModule.forFeature<InvoiceStatus, number>({
      name: INVOICE_STATE_MACHINE,
      transition: InvoiceTransition,
      states: INVOICE_STATES,
      // SendInvoicePdfToCustomer: the PDF and its email.
      imports: [ChangelogModule, EmailsClientModule, DocumentsModule],
      post: [InvoiceStatusChangelog],
    }),
    DocumentsModule,
    CustomersModule,
  ],
  controllers: [InvoicesController],
  providers: [InvoicesService, InvoiceDocumentSource],
  exports: [InvoicesService],
})
export class InvoicesModule {}
