import { email as emailTable } from '@dafne/backend-database-notifications';
import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { type Job, UnrecoverableError } from 'bullmq';
import { eq } from 'drizzle-orm';
import { EMAILS_PER_SECOND, EMAILS_QUEUE, type EmailJobData } from './emails.constants.js';
import { EmailSendError, EmailsService } from './emails.service.js';
import type { AnyDatabase } from '@dafne/backend-database';

/** The email's row isn't there (yet): its transaction hasn't committed, or rolled back. */
export class EmailNotCommittedError extends Error {
  constructor(key: string) {
    super(`Email ${key}: no row (its transaction not committed yet)`);
    this.name = 'EmailNotCommittedError';
  }
}

/**
 * Sends the queued emails, at most EMAILS_PER_SECOND across workers, and
 * records each attempt in "notifications"."email". Only an email whose row
 * is there is sent: one enqueued in a transaction waits for its commit
 * (retried), and is dropped if it never comes (a rollback). A failure is
 * retried with backoff (EMAIL_JOB_OPTIONS), unless Resend refused the email
 * (a 4xx other than 429): that one fails at once.
 */
@Processor(EMAILS_QUEUE, { limiter: { max: EMAILS_PER_SECOND, duration: 1000 } })
export class EmailsWorker extends WorkerHost {
  private readonly logger = new Logger(EmailsWorker.name);

  constructor(
    @InjectDrizzle() private readonly db: AnyDatabase,
    private readonly emails: EmailsService,
  ) {
    super();
  }

  async process(job: Job<EmailJobData>): Promise<string | undefined> {
    const { to, templateId, variables, key, attachments } = job.data;
    const attempts = job.attemptsMade + 1;
    const last = attempts >= (job.opts.attempts ?? 1);

    const [row] = await this.db
      .select({ status: emailTable.status })
      .from(emailTable)
      .where(eq(emailTable.key, key));
    if (!row) {
      if (last) {
        // Its transaction rolled back: nothing to send.
        this.logger.warn(`Email ${key}: dropped, its transaction never committed`);
        return undefined;
      }
      throw new EmailNotCommittedError(key);
    }
    if (row.status === 'sent') {
      return undefined;
    }

    let id: string | undefined;
    try {
      // The key is Resend's Idempotency-Key: a retry after a send whose
      // record failed doesn't send it twice.
      id = await this.emails.sendEmailWithTemplate(to, templateId, variables, attachments, key);
    } catch (error) {
      const refused = error instanceof EmailSendError && !error.retryable;
      const message = error instanceof Error ? error.message : String(error);
      await this.db
        .update(emailTable)
        .set({
          attempts,
          error: message,
          ...(refused || last ? { status: 'failed' as const, failedAt: new Date() } : {}),
        })
        .where(eq(emailTable.key, key));
      if (refused) {
        throw new UnrecoverableError(`${error.code} (${error.statusCode}): ${message}`);
      }
      throw error;
    }
    await this.db
      .update(emailTable)
      .set({ status: 'sent', attempts, resendId: id ?? null, error: null, sentAt: new Date() })
      .where(eq(emailTable.key, key));
    // Log keys and ids, never addresses.
    this.logger.log(`Email ${key}: sent (${id ?? 'no id'}), attempt ${attempts}`);
    return id;
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job<EmailJobData> | undefined, error: Error): void {
    this.logger.warn(`Email ${job?.data.key ?? '?'}: attempt ${job?.attemptsMade ?? '?'} failed: ${error.message}`);
  }

  @OnWorkerEvent('error')
  onError(error: Error): void {
    // Redis errors: without a listener they would crash the process.
    this.logger.warn(`Worker: ${error.message}`);
  }
}
