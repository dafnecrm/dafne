import type { ContractMessages } from "@dafne/contracts";
import type { ChangelogMessages } from "@dafne/frontend-changelog";
import type en from "../messages/en.json";
import type { routing } from "./routing";
import type { AppMessages } from "@dafne/frontend-ui/lib/messages";
import type { UserGroupsMessages } from "@dafne/frontend-user-groups";
import type { UsersMessages } from "@dafne/frontend-users";

/**
 * Typed messages: t("customers.title") only compiles if the key exists in
 * messages/en.json (or, under `contracts`, in the backend's catalog).
 * messages/it.json is checked against en.json in i18n/messages.check.ts.
 * en.json may repeat a lib's keys to override its texts (i18n/request.ts
 * merges them; i18n/messages.check.ts fails on a key the lib doesn't have).
 */
declare module "next-intl" {
  interface AppConfig {
    Locale: (typeof routing.locales)[number];
    Messages: AppMessages<typeof en, { contracts: ContractMessages; changelog: ChangelogMessages; users: UsersMessages; userGroups: UserGroupsMessages }>;
  }
}
