import { en } from "./en.ts";
import { it } from "./it.ts";

export type { InvoicesMessageKey, InvoicesMessages } from "./en.ts";

/**
 * The invoice texts, by language. Each app merges them under
 * `invoices` in its next-intl messages (i18n/request.ts) and in its
 * `Messages` type (i18n/global.d.ts).
 */
export const INVOICES_MESSAGES = { en, it };
export type InvoicesLocale = keyof typeof INVOICES_MESSAGES;
