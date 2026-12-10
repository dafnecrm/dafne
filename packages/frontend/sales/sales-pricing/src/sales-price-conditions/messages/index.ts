import { en } from "./en.ts";
import { it } from "./it.ts";

export type {
  SalesPriceConditionsMessageKey,
  SalesPriceConditionsMessages,
} from "./en.ts";

/**
 * The sales price condition texts, by language. Each app merges them under
 * `salesPriceConditions` in its next-intl messages (i18n/request.ts) and in its
 * `Messages` type (i18n/global.d.ts).
 */
export const SALES_PRICE_CONDITIONS_MESSAGES = { en, it };
export type SalesPriceConditionsLocale =
  keyof typeof SALES_PRICE_CONDITIONS_MESSAGES;
