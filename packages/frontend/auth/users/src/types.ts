import type * as contracts from "@dafne/contracts";
import type { Json } from "@dafne/contracts";

/*
 * API types come from the backend's contracts (dates arrive as strings,
 * hence Json<...>), so they can't drift from what apps/auth/api returns.
 */
export type ListedUser = Json<contracts.ListedUser>;
export type UsersList = Json<contracts.UsersList>;
export type UserAccount = Json<contracts.UserAccount>;
export type UserSession = Json<contracts.UserActiveSession>;
export type UserDetail = Json<contracts.UserDetail>;
/** A user as a picker shows them (UserSelect). */
export type UserOption = contracts.UserOption;
export type { UserRole } from "@dafne/contracts";
export type UserPasskey = Json<contracts.UserPasskey>;
export type SecuritySettings = Json<contracts.SecuritySettings>;
export type UserApp = contracts.UserApp;
export type { SetUserAppsBodyInput, SetUserTwoFactorBodyInput, SecuritySettingsBodyInput, TwoFactorChannelId } from "@dafne/contracts";
