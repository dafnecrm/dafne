import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDrizzle } from '@nestjs/drizzle';
import { EmailsClient, EmailTemplateResolver } from '@dafne/backend-notifications';
import { DEFAULT_LANGUAGE } from '@dafne/contracts';
import { DEFAULT_TIMEZONE, Task, type TaskContext, type TaskHandler } from '@dafne/backend-tasks';
import type { Database } from '@dafne/backend-database-core';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The due date as the email shows it: in the default language (users have
 * none of their own) and the tasks' timezone, e.g. "Dec 4, 2026, 9:30 AM".
 */
const DUE_DATE_FORMAT = new Intl.DateTimeFormat(DEFAULT_LANGUAGE, {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: DEFAULT_TIMEZONE,
});

/** Activities are reminded when due this many days ahead (a day-long window). */
export const REMINDER_DAYS_AHEAD = 2;

/**
 * Open activities due in two days: one email to each assignee, through
 * the emails' queue (EmailsClient). The window is one day long, as the
 * task runs daily, so an activity falls in one run only; the email's key
 * (activity and due date) keeps a re-run from sending it twice: the
 * result counts the emails queued now, not those seen before.
 */
@Task({ key: 'activities.reminder', cron: '2 18 * * *', timeoutSeconds: 600 })
@Injectable()
export class ActivityReminderTask implements TaskHandler<unknown, { found: number; enqueued: number }> {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly emails: EmailsClient,
    private readonly templates: EmailTemplateResolver,
    private readonly config: ConfigService,
  ) {}

  async run(ctx: TaskContext) {
    // Users have no language of their own: the default one's template,
    // else EMAIL_TEMPLATE_ACTIVITY_REMINDER.
    const templateId =
      (await this.templates.templateIdFor('activity.reminder', DEFAULT_LANGUAGE)) ||
      this.config.get<string>('EMAIL_TEMPLATE_ACTIVITY_REMINDER');
    if (!templateId) {
      throw new Error('No email template for activity.reminder, nor EMAIL_TEMPLATE_ACTIVITY_REMINDER.');
    }
    const now = Date.now();
    const from = new Date(now + REMINDER_DAYS_AHEAD * DAY_MS);
    const to = new Date(now + (REMINDER_DAYS_AHEAD + 1) * DAY_MS);

    const activities = await this.db.query.activity.findMany({
      columns: { id: true, name: true, type: true, dueDate: true },
      where: {
        status: 'open',
        deletedAt: { isNull: true },
        dueDate: { gte: from, lt: to },
      },
      with: {
        assignedTo: { columns: { email: true, name: true } },
      },
    });

    await ctx.log.info(`${activities.length} activities due between ${from.toISOString()} and ${to.toISOString()}`);

    let enqueued = 0;
    for (const activity of activities) {
      if (ctx.signal.aborted) {
        break;
      }
      if (!activity.assignedTo?.email || !activity.dueDate) {
        await ctx.log.debug(`Activity ${activity.id}: no assignee, skipped`);
        continue;
      }
      const appUrl = this.config.get<string>('APP_URL');
      const queued = await this.emails.enqueue({
        key: `activities.reminder/${activity.id}/${activity.dueDate.toISOString()}`,
        to: activity.assignedTo.email,
        templateId,
        variables: {
          name: activity.assignedTo.name,
          activity: activity.name,
          type: activity.type,
          dueDate: DUE_DATE_FORMAT.format(activity.dueDate),
          loginUrl: `${appUrl}/sign-in?redirect=/activities/${activity.id}`,
        },
      });
      if (queued) {
        enqueued++;
      }
    }

    return { found: activities.length, enqueued };
  }
}
