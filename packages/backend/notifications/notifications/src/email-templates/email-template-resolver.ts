import { emailTemplate } from '@dafne/backend-database-notifications';
import { DEFAULT_LANGUAGE, type EmailTemplateEvent, type Language } from '@dafne/contracts';
import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq, inArray, isNull, sql } from 'drizzle-orm';
import type { AnyDatabase } from '@dafne/backend-database';

/**
 * Which Resend template an event's email uses, from the email templates
 * the admins set (EmailTemplatesService). Provided by EmailsClientModule,
 * next to EmailsClient, so senders don't load the templates' API.
 */
@Injectable()
export class EmailTemplateResolver {
  constructor(@InjectDrizzle() private readonly db: AnyDatabase) {}

  /**
   * The Resend template id of `event`'s emails in `language`, else in the
   * default language. Null when neither has one: the caller falls back to
   * its own (e.g. an env var).
   */
  async templateIdFor(event: EmailTemplateEvent, language: Language): Promise<string | null> {
    const [found] = await this.db
      .select({ resendTemplateId: emailTemplate.resendTemplateId })
      .from(emailTemplate)
      .where(
        and(
          eq(emailTemplate.event, event),
          inArray(emailTemplate.language, [language, DEFAULT_LANGUAGE]),
          isNull(emailTemplate.deletedAt),
        ),
      )
      .orderBy(sql`case ${emailTemplate.language} when ${language} then 0 else 1 end`)
      .limit(1);
    return found?.resendTemplateId ?? null;
  }
}
