import { Injectable } from '@nestjs/common';
import { Task } from '../task.decorator.js';
import type { TaskContext, TaskHandler } from '../task.types.js';
import { InjectDrizzle } from '@nestjs/drizzle';
import { type Database } from '@dafne/backend-database';

/** Finished runs are kept this many days, unless TASKS_RETENTION_DAYS says. */
export const DEFAULT_RETENTION_DAYS = 30;

/** The tasks' own housekeeping: fails lost runs, deletes old ones. */
@Task({ key: 'activities.almostDue', cron: '2 18 * * *', timeoutSeconds: 600 })
@Injectable()
export class ActivityAlmostDueTask implements TaskHandler<unknown, void> {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async run(ctx: TaskContext) {
    const results = await this.db.query.activity.findMany({
      where: {
        status: { in: ["open"] },
        deletedAt: { isNull: true },
      },
    });
  }
}
