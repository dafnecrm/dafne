import { en } from "./en.ts";
import { it } from "./it.ts";

export type { PaymentTermsMessageKey, PaymentTermsMessages } from "./en.ts";

/**
 * The payment term texts, by language. Each app merges them under
 * `paymentTerms` in its next-intl messages (i18n/request.ts) and in its
 * `Messages` type (i18n/global.d.ts).
 */
export const PAYMENT_TERMS_MESSAGES = { en, it };
export type PaymentTermsLocale = keyof typeof PAYMENT_TERMS_MESSAGES;
