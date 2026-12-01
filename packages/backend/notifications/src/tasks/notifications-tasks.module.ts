import { DatabaseModule } from '@dafne/backend-database';
import { Module } from '@nestjs/common';
import { EmailsClientModule } from '../emails.module.js';
import { EmailsCleanupTask } from './emails-cleanup.task.js';

/**
 * The notifications' scheduled tasks (`@Task` providers): only
 * apps/sales-tasks imports it, next to TasksModule.
 */
@Module({
  imports: [DatabaseModule, EmailsClientModule],
  providers: [EmailsCleanupTask],
})
export class NotificationsTasksModule {}
