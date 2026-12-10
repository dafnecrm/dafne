import { en } from "./en.ts";
import { it } from "./it.ts";

export type {
  PriceConditionsMessageKey,
  PriceConditionsMessages,
} from "./en.ts";

/**
 * The price condition texts, by language. Each app merges them under
 * `priceConditions` in its next-intl messages (i18n/request.ts) and in its
 * `Messages` type (i18n/global.d.ts).
 */
export const PRICE_CONDITIONS_MESSAGES = { en, it };
export type PriceConditionsLocale = keyof typeof PRICE_CONDITIONS_MESSAGES;
