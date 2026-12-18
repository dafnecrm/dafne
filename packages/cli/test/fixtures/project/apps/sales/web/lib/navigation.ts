import type { Messages } from "next-intl";
import type { NavItem } from "@dafne/frontend-ui/lib/nav-items";
import { ContactIcon, HouseIcon, UserIcon, UsersIcon } from "lucide-react";

/** A label: a key of the `nav` messages, translated where it's shown. */
export type NavTitle = keyof Messages["nav"];

/** Who sees a section. */
export interface NavVisibility {
  /** Only shown to users with the `admin` role. */
  adminOnly?: boolean;
  /** Not in the sidebar, only in the breadcrumb. */
  hidden?: boolean;
}

/** Sidebar navigation: sections with their pages. */
export const NAV_SECTIONS: NavItem<NavTitle, NavVisibility>[] = [
  {
    label: "home",
    url: "/",
    children: [{ label: "dashboard", url: "/", icon: HouseIcon }],
  },
  {
    label: "crm",
    url: "/customers",
    children: [{ label: "customers", url: "/customers", icon: ContactIcon }],
  },
  {
    label: "admin",
    url: "/users",
    adminOnly: true,
    children: [{ label: "users", url: "/users", icon: UsersIcon }],
  },
  {
    label: "account",
    url: "/account",
    children: [{ label: "account", url: "/account", icon: UserIcon }],
  },
];
