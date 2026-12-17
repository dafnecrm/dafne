import type { ContractMessages } from "@dafne/contracts";
import type { CustomersMessages } from "@dafne/frontend-customers";
import type { ActivitiesMessages } from "@dafne/frontend-activities";
import type { GeoMessages } from "@dafne/frontend-geo";
import type { ProductsMessages } from "@dafne/frontend-products";
import type { SalesOrdersMessages } from "@dafne/frontend-sales-orders";
import type en from "../messages/en.json";
import type { routing } from "./routing";
import type { AppMessages } from "@dafne/frontend-ui/lib/messages";

/**
 * Typed messages: t("customers.title") only compiles if the key exists in
 * messages/en.json (or, under `contracts`, in the backend's catalog, and
 * under `customers`, `activities`, `products`, `salesOrders` and `geo`, in their
 * @dafne/frontend-* libs).
 * messages/it.json is checked against en.json in i18n/messages.check.ts.
 * en.json may repeat a lib's keys to override its texts (i18n/request.ts
 * merges them; i18n/messages.check.ts fails on a key the lib doesn't have).
 */
declare module "next-intl" {
  interface AppConfig {
    Locale: (typeof routing.locales)[number];
    Messages: AppMessages<
      typeof en,
      {
        contracts: ContractMessages;
        geo: GeoMessages;
        customers: CustomersMessages;
        activities: ActivitiesMessages;
        products: ProductsMessages;
        salesOrders: SalesOrdersMessages;
      }
    >;
  }
}
