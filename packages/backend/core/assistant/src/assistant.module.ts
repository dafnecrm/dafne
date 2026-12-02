import { ActivitiesModule } from '@dafne/backend-activities';
import { CrudHooksModule } from '@dafne/backend-crud';
import { CustomersModule } from '@dafne/backend-customers';
import { ProductsModule } from '@dafne/backend-products';
import { PermissionsModule } from '@dafne/backend-permissions';
import { Module } from '@nestjs/common';
import { AssistantController } from './chat/assistant.controller.js';
import { ChatService } from './chat/chat.service.js';
import { ConversationsService } from './chat/conversations.service.js';
import { ModelFactory } from './chat/model-factory.js';
import { AssistantTools } from './tools/assistant-tools.js';
import { AssistantToolsModule } from './tools/assistant-tools.module.js';
import { CoreAssistantToolkit } from './tools/core-toolkit.js';

/**
 * The AI assistant's conversations. Its settings (providers, models,
 * agents) are the modules next to it, for super-admins. Its tools are the
 * toolkits of the app: core's (customers, activities, products) here, the
 * scenarios' with AssistantToolsModule.forFeature (e.g.
 * @dafne/backend-assistant-sales). Needs the global ConfigModule (API keys)
 * and CacheModule (rate limit) of the app.
 */
@Module({
  imports: [
    CrudHooksModule,
    PermissionsModule,
    AssistantToolsModule,
    AssistantToolsModule.forFeature(CoreAssistantToolkit, {
      imports: [CustomersModule, ActivitiesModule, ProductsModule],
    }),
  ],
  controllers: [AssistantController],
  providers: [ModelFactory, AssistantTools, ConversationsService, ChatService],
  exports: [ConversationsService],
})
export class AssistantModule {}
