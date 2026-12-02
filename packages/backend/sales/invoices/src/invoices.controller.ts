import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { Session } from '@dafne/backend-session';
import type { UserSession } from '@dafne/backend-session';
import { IdPipe, ZodValidationPipe } from '@dafne/backend-common';
import {
  invoiceBodySchema,
  listInvoicesQuerySchema,
  invoicedPositionsQuerySchema,
  type InvoicedPositionsQuery,
  listChangesQuerySchema,
  invoiceStatusBodySchema,
  type InvoiceStatus,
  type InvoiceStatusBody,
  type ListChangesQuery,
  type ChangesList,
  type InvoiceBody,
  type InvoiceDetail,
  type InvoicesList,
  type ListInvoicesQuery,
} from '@dafne/contracts';
import type { CrudController } from '@dafne/backend-crud';
import { InvoicesService } from './invoices.service.js';
import { ChangelogService } from '@dafne/backend-changelog';
import { INVOICES_RESOURCE } from './invoice.changelog.js';

/** Invoices, for any signed-in user (the global auth guard checks it). */
@Controller('invoices')
export class InvoicesController implements CrudController<
  number,
  ListInvoicesQuery,
  InvoicesList,
  InvoiceBody,
  InvoiceDetail
> {
  constructor(
    private readonly invoicesService: InvoicesService,
    private readonly changelog: ChangelogService,
  ) {}

  @Get()
  list(
    @Query(new ZodValidationPipe(listInvoicesQuerySchema))
    query: ListInvoicesQuery,
  ): Promise<InvoicesList> {
    return this.invoicesService.list(query);
  }

  /** The positions of a sales order's items its invoices already hold. Before `:id`. */
  @Get('invoiced-positions')
  invoicedPositions(
    @Query(new ZodValidationPipe(invoicedPositionsQuerySchema))
    query: InvoicedPositionsQuery,
  ): Promise<number[]> {
    return this.invoicesService.invoicedPositions(query.salesOrderId);
  }

  @Get(':id')
  get(@Param('id', IdPipe) id: number): Promise<InvoiceDetail> {
    return this.invoicesService.get(id);
  }

  /** The changes of an invoice, newest first. 404 if it doesn't exist or is deleted. */
  @Get(':id/changes')
  async changes(
    @Param('id', IdPipe) id: number,
    @Query(new ZodValidationPipe(listChangesQuerySchema))
    query: ListChangesQuery,
  ): Promise<ChangesList> {
    await this.invoicesService.get(id);
    return this.changelog.list(INVOICES_RESOURCE, id, query);
  }

  @Post()
  create(
    @Body(new ZodValidationPipe(invoiceBodySchema)) body: InvoiceBody,
    @Session() session: UserSession,
  ): Promise<InvoiceDetail> {
    return this.invoicesService.create(body, session.user);
  }

  @Put(':id')
  update(
    @Param('id', IdPipe) id: number,
    @Body(new ZodValidationPipe(invoiceBodySchema)) body: InvoiceBody,
    @Session() session: UserSession,
  ): Promise<InvoiceDetail> {
    return this.invoicesService.update(id, body, session.user);
  }

  /** Logical delete. */
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(
    @Param('id', IdPipe) id: number,
    @Session() session: UserSession,
  ): Promise<void> {
    await this.invoicesService.delete(id, session.user);
  }

  /** Moves the invoice to another status (see INVOICE_STATES). */
  @Post(':id/status')
  @HttpCode(HttpStatus.OK)
  changeInvoiceStatus(
    @Param('id', IdPipe) id: number,
    @Body(new ZodValidationPipe(invoiceStatusBodySchema))
    body: InvoiceStatusBody,
    @Session() session: UserSession,
  ): Promise<InvoiceDetail> {
    return this.invoicesService.changeInvoiceStatus(
      id,
      body.status,
      session.user,
    );
  }

  /** The statuses an invoice in the body's `status` can move to (see INVOICE_STATES). */
  @Post('next-statuses')
  @HttpCode(HttpStatus.OK)
  nextStatuses(
    @Body(new ZodValidationPipe(invoiceStatusBodySchema))
    body: InvoiceStatusBody,
  ): InvoiceStatus[] {
    return this.invoicesService.nextStatuses(body.status);
  }
}
