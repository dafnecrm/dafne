import type { ConnectionOptions, DefaultJobOptions } from 'bullmq';

/** The BullMQ queue every email goes through (`dafne:emails:*` in Redis). */
export const EMAILS_QUEUE = 'emails';

/** Redis keys of the queue start with it, like the tasks' queue. */
export const EMAILS_QUEUE_PREFIX = 'dafne';

/** The Redis of the queue when REDIS_URL isn't set (compose.yaml's, in development). */
export const DEFAULT_REDIS_URL = 'redis://localhost:6379';

/** Emails sent per second at most, by all the workers (Resend's limit). */
export const EMAILS_PER_SECOND = 2;

/**
 * Retries with backoff (30 s, 1 m, 2 m, 4 m…); then the job stays failed
 * in Redis 7 days (its attachments with it). Sent ones go at once:
 * "notifications"."email" keeps the outcome, and keeps a key from being
 * queued again.
 */
export const EMAIL_JOB_OPTIONS: DefaultJobOptions = {
  attempts: 6,
  backoff: { type: 'exponential', delay: 30_000 },
  removeOnComplete: true,
  removeOnFail: { age: 7 * 24 * 60 * 60 },
};

/** An email enqueued in a transaction is sent no sooner than this, after its commit. */
export const COMMIT_DELAY_MS = 2000;

/** A queued email whose row is older than this, with no job, was lost (EmailsCleanupTask). */
export const LOST_AFTER_MS = 24 * 60 * 60 * 1000;

/** An email's file: base64, as job data is JSON (keep it small: it sits in Redis). */
export interface EmailAttachment {
  filename: string;
  /** The file's bytes, base64. */
  content: string;
}

/** An email to send with one of Resend's templates. */
export interface EmailJobData {
  to: string | string[];
  templateId: string;
  variables: Record<string, string>;
  /** Names the email for good: its row's key, the job's id and Resend's Idempotency-Key. */
  key: string;
  attachments?: EmailAttachment[];
}

/**
 * BullMQ's connection to the Redis at `url` (ioredis). Workers need
 * `maxRetriesPerRequest: null`: their blocking commands wait for jobs.
 */
export function redisConnection(url: string | undefined): ConnectionOptions {
  return { url: url || DEFAULT_REDIS_URL, maxRetriesPerRequest: null };
}
