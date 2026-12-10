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
  priceConditionBodySchema,
  listPriceConditionsQuerySchema,
  listChangesQuerySchema,
  type ListChangesQuery,
  type ChangesList,
  type PriceConditionBody,
  type PriceConditionDetail,
  type PriceConditionsList,
  type ListPriceConditionsQuery,
} from '@dafne/contracts';
import type { CrudController } from '@dafne/backend-crud';
import { PriceConditionsService } from './price-conditions.service.js';
import { ChangelogService } from '@dafne/backend-changelog';
import { PRICE_CONDITIONS_RESOURCE } from './price-condition.changelog.js';

/**
 * Price conditions, for any signed-in user (the global auth guard checks it);
 * the writes need the PriceCondition permissions (@Can).
 */
@Controller('price-conditions')
export class PriceConditionsController implements CrudController<
  number,
  ListPriceConditionsQuery,
  PriceConditionsList,
  PriceConditionBody,
  PriceConditionDetail
> {
  constructor(
    private readonly priceConditionsService: PriceConditionsService,
    private readonly changelog: ChangelogService,
  ) {}

  @Get()
  list(
    @Query(new ZodValidationPipe(listPriceConditionsQuerySchema))
    query: ListPriceConditionsQuery,
  ): Promise<PriceConditionsList> {
    return this.priceConditionsService.list(query);
  }

  @Get(':id')
  get(@Param('id', IdPipe) id: number): Promise<PriceConditionDetail> {
    return this.priceConditionsService.get(id);
  }

  /** The changes of a price condition, newest first. 404 if it doesn't exist or is deleted. */
  @Get(':id/changes')
  async changes(
    @Param('id', IdPipe) id: number,
    @Query(new ZodValidationPipe(listChangesQuerySchema))
    query: ListChangesQuery,
  ): Promise<ChangesList> {
    await this.priceConditionsService.get(id);
    return this.changelog.list(PRICE_CONDITIONS_RESOURCE, id, query);
  }

  @Post()
  @Can('create', 'PriceCondition')
  create(
    @Body(new ZodValidationPipe(priceConditionBodySchema))
    body: PriceConditionBody,
    @Session() session: UserSession,
  ): Promise<PriceConditionDetail> {
    return this.priceConditionsService.create(body, session.user);
  }

  @Put(':id')
  @Can('update', 'PriceCondition')
  update(
    @Param('id', IdPipe) id: number,
    @Body(new ZodValidationPipe(priceConditionBodySchema))
    body: PriceConditionBody,
    @Session() session: UserSession,
  ): Promise<PriceConditionDetail> {
    return this.priceConditionsService.update(id, body, session.user);
  }

  /** Logical delete. */
  @Delete(':id')
  @Can('delete', 'PriceCondition')
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(
    @Param('id', IdPipe) id: number,
    @Session() session: UserSession,
  ): Promise<void> {
    await this.priceConditionsService.delete(id, session.user);
  }
}
