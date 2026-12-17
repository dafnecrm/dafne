import type { ContractMessages } from "@dafne/contracts";
import type { ChangelogMessages } from "@dafne/frontend-changelog";
import type { CustomersMessages } from "@dafne/frontend-customers";
import type { ActivitiesMessages } from "@dafne/frontend-activities";
import type { GeoMessages } from "@dafne/frontend-geo";
import type { ProductsMessages } from "@dafne/frontend-products";
import type { SalesOrdersMessages } from "@dafne/frontend-sales-orders";
import type en from "../messages/en.json";
import type { routing } from "./routing";
import type { AppMessages } from "@dafne/frontend-ui/lib/messages";
import type { SalesOrderTypesMessages } from "@dafne/frontend-sales-order-types";
import type { AssistantProvidersMessages } from "@dafne/frontend-assistant/assistant-providers";
import type { AssistantModelsMessages } from "@dafne/frontend-assistant/assistant-models";
import type { AssistantChatMessages } from "@dafne/frontend-assistant/chat";
import type { AssistantAgentsMessages } from "@dafne/frontend-assistant/assistant-agents";
import type { UserGroupsMessages } from "@dafne/frontend-user-groups";
import type { UsersMessages } from "@dafne/frontend-users";
import type { UomsMessages } from "@dafne/frontend-products/uoms";
import type { UomConversionsMessages } from "@dafne/frontend-products/uom-conversions";
import type { QuotationsMessages } from "@dafne/frontend-quotations";
import type { DocumentsMessages, DocumentTemplatesMessages } from "@dafne/frontend-documents";
import type { TasksMessages } from "@dafne/frontend-tasks";
import type { InvoicesMessages } from "@dafne/frontend-invoices";
import type { PaymentTermsMessages } from "@dafne/frontend-payment-terms";
import type { EmailTemplatesMessages } from "@dafne/frontend-notifications/email-templates";
import type { PriceConditionsMessages } from "@dafne/frontend-pricing/price-conditions";
import type { SalesPriceConditionsMessages } from "@dafne/frontend-sales-pricing/sales-price-conditions";

/**
 * Typed messages: t("customers.title") only compiles if the key exists in
 * messages/en.json (or, under `contracts`, in the backend's catalog, and
 * under `customers`, `activities`, `products`, `salesOrders`, `changelog`, `users` and `geo`, in their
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
        salesOrderTypes: SalesOrderTypesMessages;
        changelog: ChangelogMessages;
        assistantProviders: AssistantProvidersMessages;
        assistantModels: AssistantModelsMessages;
        assistantAgents: AssistantAgentsMessages;
        assistantChat: AssistantChatMessages;
        users: UsersMessages;
        userGroups: UserGroupsMessages;
        uoms: UomsMessages;
        uomConversions: UomConversionsMessages;
        quotations: QuotationsMessages;
        documentTemplates: DocumentTemplatesMessages;
        documents: DocumentsMessages;
        tasks: TasksMessages;
        invoices: InvoicesMessages;
        paymentTerms: PaymentTermsMessages;
        emailTemplates: EmailTemplatesMessages;
        priceConditions: PriceConditionsMessages;
        salesPriceConditions: SalesPriceConditionsMessages;
      }
    >;
  }
}
