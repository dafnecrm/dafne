import type { Database } from '@dafne/backend-database';
import { email as emailTable } from '@dafne/backend-database-notifications';
import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import type { Queue } from 'bullmq';
import { eq } from 'drizzle-orm';
import { COMMIT_DELAY_MS, EMAILS_QUEUE, type EmailJobData } from './emails.constants.js';

/** Where the email's row is written: the database, or a caller's transaction. */
export type EmailsExecutor = Pick<Database, 'insert'>;

export interface EnqueueOptions {
  /**
   * The caller's transaction (e.g. a state machine's): the email's row is
   * part of it, and EmailsWorker sends only once it's committed, so a
   * rollback sends nothing.
   */
  tx?: EmailsExecutor;
}

/**
 * Enqueues emails, from any backend: EmailsWorker (apps/sales-tasks)
 * sends them, retrying with backoff and within Resend's rate limit.
 * Needs the app's DatabaseModule ("notifications"."email").
 */
@Injectable()
export class EmailsClient {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    @InjectQueue(EMAILS_QUEUE) private readonly queue: Queue<EmailJobData>,
  ) {}

  /**
   * Queues an email; doesn't wait for it. `key` names it for good (e.g.
   * `activities.reminder/42/2026-12-03T…`): a key already enqueued once,
   * whatever came of it, is ignored, so re-runs are safe. Returns whether
   * it was queued.
   */
  async enqueue(email: EmailJobData, { tx }: EnqueueOptions = {}): Promise<boolean> {
    const [row] = await (tx ?? this.db)
      .insert(emailTable)
      .values({ key: email.key, templateId: email.templateId })
      .onConflictDoNothing({ target: emailTable.key })
      .returning({ id: emailTable.id });
    if (!row) {
      return false;
    }
    try {
      await this.queue.add('email', email, {
        jobId: emailJobId(email.key),
        // In a transaction: leave it time to commit, or the first attempt
        // finds no row and waits for the backoff.
        ...(tx ? { delay: COMMIT_DELAY_MS } : {}),
      });
    } catch (error) {
      // Not queued: free the key, or the email could never be sent. In a
      // transaction, the caller's rollback frees it.
      if (!tx) {
        await this.db.delete(emailTable).where(eq(emailTable.id, row.id));
      }
      throw error;
    }
    return true;
  }
}

/** The job's id for a key: BullMQ refuses ':' in custom ids. */
export function emailJobId(key: string): string {
  return `email/${key.replaceAll(':', '/')}`;
}
