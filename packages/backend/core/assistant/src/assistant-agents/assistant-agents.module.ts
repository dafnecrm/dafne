import { CrudHooksModule } from '@dafne/backend-crud';
import { Module } from '@nestjs/common';
import { AssistantAgentsService } from './assistant-agents.service.js';
import { AssistantAgentsController } from './assistant-agents.controller.js';

@Module({
  imports: [CrudHooksModule],
  controllers: [AssistantAgentsController],
  providers: [AssistantAgentsService],
  exports: [AssistantAgentsService],
})
export class AssistantAgentsModule {}
