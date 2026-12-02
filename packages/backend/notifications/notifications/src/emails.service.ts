import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { type Attachment, Resend } from 'resend';

/** Resend refused or failed to send an email. */
export class EmailSendError extends Error {
  constructor(
    message: string,
    /** Resend's HTTP status, if any: a 4xx other than 429 won't get better by retrying. */
    readonly statusCode: number | null,
    readonly code: string,
  ) {
    super(message);
    this.name = 'EmailSendError';
  }

  /** Worth retrying: rate limited, Resend's own errors, or no answer. */
  get retryable(): boolean {
    return this.statusCode === null || this.statusCode === 429 || this.statusCode >= 500;
  }
}

/**
 * Resend's client (RESEND_API_KEY). Sends at once: features enqueue
 * emails with EmailsClient instead, and EmailsWorker sends them. The
 * sender is EMAIL_FROM (e.g. `Dafne <noreply@example.com>`, a domain
 * verified in Resend) when set, else the template's own.
 */
@Injectable()
export class EmailsService {
  private readonly resend: Resend;
  private readonly from: string | undefined;

  constructor(config: ConfigService) {
    this.resend = new Resend(config.getOrThrow('RESEND_API_KEY'));
    this.from = config.get<string>('EMAIL_FROM') || undefined;
  }

  /**
   * Sends an email with a template; throws EmailSendError when Resend
   * answers with an error (its client returns it instead of throwing).
   */
  async sendEmailWithTemplate(
    to: string | string[],
    templateId: string,
    variables: Record<string, string>,
    // A string content is base64 (Resend's API).
    attachments?: Attachment[],
    idempotencyKey?: string,
  ): Promise<string | undefined> {
    const { data, error } = await this.resend.emails.send(
      { ...(this.from ? { from: this.from } : {}), to, template: { id: templateId, variables }, attachments },
      idempotencyKey ? { idempotencyKey } : undefined,
    );
    if (error) {
      throw new EmailSendError(error.message, error.statusCode, error.name);
    }
    return data?.id;
  }
}
