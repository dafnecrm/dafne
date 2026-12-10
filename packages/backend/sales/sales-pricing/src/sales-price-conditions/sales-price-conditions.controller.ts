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
import { Can } from '@dafne/backend-permissions';
import { Session } from '@dafne/backend-session';
import type { UserSession } from '@dafne/backend-session';
import { IdPipe, ZodValidationPipe } from '@dafne/backend-common';
import {
  salesPriceConditionBodySchema,
  listSalesPriceConditionsQuerySchema,
  type SalesPriceConditionBody,
  type SalesPriceConditionDetail,
  type SalesPriceConditionsList,
  type ListSalesPriceConditionsQuery,
} from '@dafne/contracts';
import type { CrudController } from '@dafne/backend-crud';
import { SalesPriceConditionsService } from './sales-price-conditions.service.js';

/**
 * Sales price conditions, for any signed-in user (the global auth guard checks it);
 * the writes need the SalesPriceCondition permissions (@Can).
 */
@Controller('sales-price-conditions')
export class SalesPriceConditionsController implements CrudController<
  number,
  ListSalesPriceConditionsQuery,
  SalesPriceConditionsList,
  SalesPriceConditionBody,
  SalesPriceConditionDetail
> {
  constructor(
    private readonly salesPriceConditionsService: SalesPriceConditionsService,
  ) {}

  @Get()
  list(
    @Query(new ZodValidationPipe(listSalesPriceConditionsQuerySchema))
    query: ListSalesPriceConditionsQuery,
  ): Promise<SalesPriceConditionsList> {
    return this.salesPriceConditionsService.list(query);
  }

  @Get(':id')
  get(@Param('id', IdPipe) id: number): Promise<SalesPriceConditionDetail> {
    return this.salesPriceConditionsService.get(id);
  }

  @Post()
  @Can('create', 'SalesPriceCondition')
  create(
    @Body(new ZodValidationPipe(salesPriceConditionBodySchema))
    body: SalesPriceConditionBody,
    @Session() session: UserSession,
  ): Promise<SalesPriceConditionDetail> {
    return this.salesPriceConditionsService.create(body, session.user);
  }

  @Put(':id')
  @Can('update', 'SalesPriceCondition')
  update(
    @Param('id', IdPipe) id: number,
    @Body(new ZodValidationPipe(salesPriceConditionBodySchema))
    body: SalesPriceConditionBody,
    @Session() session: UserSession,
  ): Promise<SalesPriceConditionDetail> {
    return this.salesPriceConditionsService.update(id, body, session.user);
  }

  /** Logical delete. */
  @Delete(':id')
  @Can('delete', 'SalesPriceCondition')
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(
    @Param('id', IdPipe) id: number,
    @Session() session: UserSession,
  ): Promise<void> {
    await this.salesPriceConditionsService.delete(id, session.user);
  }
}
