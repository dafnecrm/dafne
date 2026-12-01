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
  emailTemplateBodySchema,
  listEmailTemplatesQuerySchema,
  type EmailTemplateBody,
  type EmailTemplateDetail,
  type EmailTemplatesList,
  type ListEmailTemplatesQuery,
} from '@dafne/contracts';
import type { CrudController } from '@dafne/backend-crud';
import { EmailTemplatesService } from './email-templates.service.js';

/**
 * Email templates: every signed-in user reads them, writing takes the
 * EmailTemplate permissions (admins have them all).
 */
@Controller('email-templates')
export class EmailTemplatesController implements CrudController<
  number,
  ListEmailTemplatesQuery,
  EmailTemplatesList,
  EmailTemplateBody,
  EmailTemplateDetail
> {
  constructor(private readonly emailTemplatesService: EmailTemplatesService) {}

  @Get()
  list(
    @Query(new ZodValidationPipe(listEmailTemplatesQuerySchema))
    query: ListEmailTemplatesQuery,
  ): Promise<EmailTemplatesList> {
    return this.emailTemplatesService.list(query);
  }

  @Get(':id')
  get(@Param('id', IdPipe) id: number): Promise<EmailTemplateDetail> {
    return this.emailTemplatesService.get(id);
  }

  @Post()
  @Can('create', 'EmailTemplate')
  create(
    @Body(new ZodValidationPipe(emailTemplateBodySchema))
    body: EmailTemplateBody,
    @Session() session: UserSession,
  ): Promise<EmailTemplateDetail> {
    return this.emailTemplatesService.create(body, session.user);
  }

  @Put(':id')
  @Can('update', 'EmailTemplate')
  update(
    @Param('id', IdPipe) id: number,
    @Body(new ZodValidationPipe(emailTemplateBodySchema))
    body: EmailTemplateBody,
    @Session() session: UserSession,
  ): Promise<EmailTemplateDetail> {
    return this.emailTemplatesService.update(id, body, session.user);
  }

  /** Logical delete. */
  @Delete(':id')
  @Can('delete', 'EmailTemplate')
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(
    @Param('id', IdPipe) id: number,
    @Session() session: UserSession,
  ): Promise<void> {
    await this.emailTemplatesService.delete(id, session.user);
  }
}
