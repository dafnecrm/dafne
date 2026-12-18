import type { MessageKeys, Messages, NestedKeyOf } from "next-intl";
import type { NavItem } from "@dafne/frontend-ui/lib/nav-items";
import {
  KeyRoundIcon,
  LayoutGridIcon,
  SettingsIcon,
  ShieldCheckIcon,
  UserIcon,
  UsersIcon,
  UsersRoundIcon,
} from "lucide-react";

/** A label: a key of the `nav` messages, translated where it's shown. */
export type NavTitle = MessageKeys<Messages["nav"], NestedKeyOf<Messages["nav"]>>;

/** Who sees a section. */
export interface NavVisibility {
  /** Only shown to global admins (the users, groups and security settings). */
  adminOnly?: boolean;
}

/**
 * Sidebar navigation, as the apps': sections with their pages. A
 * section's url is where its breadcrumb level links to; the sidebar
 * doesn't show it.
 */
export const NAV_SECTIONS: NavItem<NavTitle, NavVisibility>[] = [
  { label: "apps", url: "/", icon: LayoutGridIcon },
  {
    label: "account",
    url: "/account",
    icon: UserIcon,
    children: [
      { label: "profile", url: "/account", icon: UserIcon },
      { label: "password", url: "/account/password", icon: KeyRoundIcon },
    ],
  },
  // Shared by every app: their APIs are apps/auth/api's (the groups'
  // permissions each app's own, APP_API_URLS).
  {
    label: "admin",
    url: "/admin/users",
    icon: SettingsIcon,
    adminOnly: true,
    children: [
      { label: "users", url: "/admin/users", icon: UsersIcon },
      { label: "userGroups", url: "/admin/user-groups", icon: UsersRoundIcon },
      { label: "securitySettings", url: "/admin/security-settings", icon: ShieldCheckIcon },
    ],
  },
];
