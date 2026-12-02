import { email as emailTable } from '@dafne/backend-database-notifications';
import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import type { JobState, Queue } from 'bullmq';
import { and, eq, ne } from 'drizzle-orm';
import { COMMIT_DELAY_MS, EMAILS_QUEUE, type EmailJobData } from './emails.constants.js';
import type { AnyDatabase } from '@dafne/backend-database';

/** Where the email's row is written: the database, or a caller's transaction. */
export type EmailsExecutor = Pick<AnyDatabase, 'insert'>;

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
    @InjectDrizzle() private readonly db: AnyDatabase,
    @InjectQueue(EMAILS_QUEUE) private readonly queue: Queue<EmailJobData>,
  ) {}

  /**
   * Queues an email; doesn't wait for it. `key` names it for good (e.g.
   * `activities.reminder/42/2026-12-03T…`): a key already sent, or still
   * on its way (its job waiting, delayed or running), is ignored, so
   * re-runs never send twice. A key whose email failed, or never left
   * (its job finished without sending it), is queued again with this
   * data: re-running a task retries what it couldn't send (e.g. after a
   * template's fix). Returns whether it was queued.
   */
  async enqueue(email: EmailJobData, { tx }: EnqueueOptions = {}): Promise<boolean> {
    const [row] = await (tx ?? this.db)
      .insert(emailTable)
      .values({ key: email.key, templateId: email.templateId })
      .onConflictDoNothing({ target: emailTable.key })
      .returning({ id: emailTable.id });
    if (!row) {
      // In a transaction, never: a rollback couldn't take back the job,
      // and the worker would send the email of a row left as it was.
      return tx ? false : this.requeue(email);
    }
    try {
      // A job left by an earlier row of this key (deleted since): a
      // finished one would make the add a no-op (BullMQ keeps their ids),
      // one on its way sends this row.
      if (await this.pendingJob(email.key)) {
        return true;
      }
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

  /**
   * Queues again a key already recorded, unless it's sent or its job is
   * still on its way: its row goes back to queued, a finished job is
   * replaced by one with `email`'s data.
   */
  private async requeue(email: EmailJobData): Promise<boolean> {
    if ((await this.pendingJob(email.key)) !== null) {
      return false;
    }
    // Back to queued, unless sent meanwhile: the condition makes it atomic.
    const [row] = await this.db
      .update(emailTable)
      .set({ status: 'queued', templateId: email.templateId, attempts: 0, error: null, failedAt: null, queuedAt: new Date() })
      .where(and(eq(emailTable.key, email.key), ne(emailTable.status, 'sent')))
      .returning({ id: emailTable.id });
    if (!row) {
      return false;
    }
    // No delay: the row is already committed.
    await this.queue.add('email', email, { jobId: emailJobId(email.key) });
    return true;
  }

  /**
   * Clears the way for the key's job: removes a finished one (failed or
   * completed). Null when there's none (any more); the job's state when
   * one is still on its way (waiting, delayed, running), which stays.
   */
  private async pendingJob(key: string): Promise<JobState | null> {
    const job = await this.queue.getJob(emailJobId(key));
    if (!job) {
      return null;
    }
    const state = await job.getState();
    if (state === 'unknown') {
      // Gone meanwhile.
      return null;
    }
    if (state === 'failed' || state === 'completed') {
      await job.remove();
      return null;
    }
    return state;
  }
}

/** The job's id for a key: BullMQ refuses ':' in custom ids. */
export function emailJobId(key: string): string {
  return `email/${key.replaceAll(':', '/')}`;
}
