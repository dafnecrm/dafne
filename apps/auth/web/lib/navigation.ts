import type { MessageKeys, Messages, NestedKeyOf } from "next-intl";
import type { NavItem } from "@dafne/frontend-ui/lib/nav-items";
import { HouseIcon, KeyRoundIcon, LayoutGridIcon, UserIcon } from "lucide-react";

/** A label: a key of the `nav` messages, translated where it's shown. */
export type NavTitle = MessageKeys<Messages["nav"], NestedKeyOf<Messages["nav"]>>;

/**
 * Sidebar navigation, as the apps': sections with their pages. A
 * section's url is where its breadcrumb level links to; the sidebar
 * doesn't show it.
 */
export const NAV_SECTIONS: NavItem<NavTitle>[] = [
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
];
