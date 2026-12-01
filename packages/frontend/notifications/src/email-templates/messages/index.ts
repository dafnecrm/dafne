import { en } from "./en.ts";
import { it } from "./it.ts";

export type { EmailTemplatesMessageKey, EmailTemplatesMessages } from "./en.ts";

/**
 * The email template texts, by language. Each app merges them under
 * `emailTemplates` in its next-intl messages (i18n/request.ts) and in its
 * `Messages` type (i18n/global.d.ts).
 */
export const EMAIL_TEMPLATES_MESSAGES = { en, it };
export type EmailTemplatesLocale = keyof typeof EMAIL_TEMPLATES_MESSAGES;
