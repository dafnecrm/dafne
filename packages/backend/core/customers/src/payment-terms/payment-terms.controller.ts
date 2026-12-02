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
import { TextIdPipe, ZodValidationPipe } from '@dafne/backend-common';
import {
  paymentTermBodySchema,
  listPaymentTermsQuerySchema,
  listChangesQuerySchema,
  type ListChangesQuery,
  type ChangesList,
  type PaymentTermBody,
  type PaymentTermDetail,
  type PaymentTermsList,
  type ListPaymentTermsQuery,
} from '@dafne/contracts';
import type { CrudController } from '@dafne/backend-crud';
import { PaymentTermsService } from './payment-terms.service.js';
import { ChangelogService } from '@dafne/backend-changelog';
import { PAYMENT_TERMS_RESOURCE } from './payment-term.changelog.js';

/** Payment terms, for any signed-in user (the global auth guard checks it). */
@Controller('payment-terms')
export class PaymentTermsController implements CrudController<
  string,
  ListPaymentTermsQuery,
  PaymentTermsList,
  PaymentTermBody,
  PaymentTermDetail
> {
  constructor(
    private readonly paymentTermsService: PaymentTermsService,
    private readonly changelog: ChangelogService,
  ) {}

  @Get()
  list(
    @Query(new ZodValidationPipe(listPaymentTermsQuerySchema))
    query: ListPaymentTermsQuery,
  ): Promise<PaymentTermsList> {
    return this.paymentTermsService.list(query);
  }

  @Get(':id')
  get(@Param('id', new TextIdPipe(5)) id: string): Promise<PaymentTermDetail> {
    return this.paymentTermsService.get(id);
  }

  /** The changes of a payment term, newest first. 404 if it doesn't exist or is deleted. */
  @Get(':id/changes')
  async changes(
    @Param('id', new TextIdPipe(5)) id: string,
    @Query(new ZodValidationPipe(listChangesQuerySchema))
    query: ListChangesQuery,
  ): Promise<ChangesList> {
    await this.paymentTermsService.get(id);
    return this.changelog.list(PAYMENT_TERMS_RESOURCE, id, query);
  }

  @Post()
  create(
    @Body(new ZodValidationPipe(paymentTermBodySchema)) body: PaymentTermBody,
    @Session() session: UserSession,
  ): Promise<PaymentTermDetail> {
    return this.paymentTermsService.create(body, session.user);
  }

  @Put(':id')
  update(
    @Param('id', new TextIdPipe(5)) id: string,
    @Body(new ZodValidationPipe(paymentTermBodySchema)) body: PaymentTermBody,
    @Session() session: UserSession,
  ): Promise<PaymentTermDetail> {
    return this.paymentTermsService.update(id, body, session.user);
  }

  /** Logical delete. */
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(
    @Param('id', new TextIdPipe(5)) id: string,
    @Session() session: UserSession,
  ): Promise<void> {
    await this.paymentTermsService.delete(id, session.user);
  }
}
