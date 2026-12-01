import { CrudHooksModule } from '@dafne/backend-crud';
import { DatabaseModule } from '@dafne/backend-database';
import { PermissionsModule } from '@dafne/backend-permissions';
import { Module } from '@nestjs/common';
import { EmailTemplatesService } from './email-templates.service.js';
import { EmailTemplatesController } from './email-templates.controller.js';

@Module({
  imports: [DatabaseModule, CrudHooksModule, PermissionsModule],
  controllers: [EmailTemplatesController],
  providers: [EmailTemplatesService],
  exports: [EmailTemplatesService],
})
export class EmailTemplatesModule {}
