import { DatabaseModule } from '@dafne/backend-database';
import { EmailsClientModule } from '@dafne/backend-notifications';
import { Module } from '@nestjs/common';
import { ActivityReminderTask } from './activity-reminder.task.js';

/**
 * The activities' scheduled tasks (`@Task` providers): only
 * apps/sales-tasks imports it, next to TasksModule.
 */
@Module({
  imports: [DatabaseModule, EmailsClientModule],
  providers: [ActivityReminderTask],
})
export class ActivitiesTasksModule {}
