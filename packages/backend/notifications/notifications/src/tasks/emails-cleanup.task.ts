import { email as emailTable } from '@dafne/backend-database-notifications';
import { Task, type TaskContext, type TaskHandler } from '@dafne/backend-tasks';
import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDrizzle } from '@nestjs/drizzle';
import type { Queue } from 'bullmq';
import { and, eq, inArray, lt, ne } from 'drizzle-orm';
import { emailJobId } from '../emails.client.js';
import { EMAILS_QUEUE, LOST_AFTER_MS, type EmailJobData } from '../emails.constants.js';
import type { AnyDatabase } from '@dafne/backend-database';

/** Emails' rows are kept this many days, unless NOTIFICATIONS_RETENTION_DAYS says. */
export const DEFAULT_RETENTION_DAYS = 90;

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The emails' housekeeping: fails the queued ones whose job is gone (Redis
 * lost it), and deletes the rows of emails sent or failed long ago. A
 * deleted key may be enqueued again: keep the retention longer than any
 * task looks back (activities.reminder looks ahead only).
 */
@Task({ key: 'notifications.cleanup', cron: '30 3 * * *', timeoutSeconds: 600 })
@Injectable()
export class EmailsCleanupTask implements TaskHandler<unknown, { lost: number; deleted: number }> {
  constructor(
    @InjectDrizzle() private readonly db: AnyDatabase,
    @InjectQueue(EMAILS_QUEUE) private readonly queue: Queue<EmailJobData>,
    private readonly config: ConfigService,
  ) {}

  async run(ctx: TaskContext) {
    const now = Date.now();

    const stale = await this.db
      .select({ id: emailTable.id, key: emailTable.key })
      .from(emailTable)
      .where(and(eq(emailTable.status, 'queued'), lt(emailTable.queuedAt, new Date(now - LOST_AFTER_MS))));
    const lost: number[] = [];
    for (const { id, key } of stale) {
      if (ctx.signal.aborted) {
        break;
      }
      if (!(await this.queue.getJob(emailJobId(key)))) {
        lost.push(id);
      }
    }
    if (lost.length) {
      await this.db
        .update(emailTable)
        .set({ status: 'failed', error: 'Job lost', failedAt: new Date() })
        .where(and(inArray(emailTable.id, lost), eq(emailTable.status, 'queued')));
      await ctx.log.warn(`${lost.length} queued emails had lost their job: failed`);
    }

    const days = Number(this.config.get<string>('NOTIFICATIONS_RETENTION_DAYS'));
    const retentionDays = Number.isInteger(days) && days > 0 ? days : DEFAULT_RETENTION_DAYS;
    const deleted = await this.db
      .delete(emailTable)
      .where(and(ne(emailTable.status, 'queued'), lt(emailTable.queuedAt, new Date(now - retentionDays * DAY_MS))));
    await ctx.log.info(`Deleted the emails older than ${retentionDays} days`);

    return { lost: lost.length, deleted: deleted.rowCount ?? 0 };
  }
}
