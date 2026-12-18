import type { MessageKeys, Messages, NestedKeyOf } from "next-intl";
import type { NavItem } from "@dafne/frontend-ui/lib/nav-items";
import {
  CalendarClockIcon,
  ContactIcon,
  HouseIcon,
  UserIcon,
  UsersIcon,
  ServerIcon,
  CpuIcon,
  BotIcon,
  UsersRoundIcon,
  RulerIcon,
  ArrowRightLeftIcon,
  FileTextIcon,
  ListClockIcon,
  GroceriesIcon,
  PackageIcon,
  BoxesLinkedIcon,
  BriefcaseBusinessIcon,
  KeyRoundIcon,
  LayoutDashboardIcon,
  SparklesIcon,
  BoxDashedIcon,
  SettingsIcon,
  ReceiptIcon,
  MailIcon,
  PercentIcon,
  ShieldCheckIcon
} from "lucide-react";

/**
 * A label: a key of the `nav` messages, translated where it's shown.
 * Nested messages use dotted paths (`customers.list`).
 */
export type NavTitle = MessageKeys<Messages["nav"], NestedKeyOf<Messages["nav"]>>;

/** Who sees a section, group or page. */
export interface NavVisibility {
  /** Only shown to users with the `admin` role (sections). */
  adminOnly?: boolean;
  /** Only shown to super-admins (e.g. the AI assistant's settings). */
  superAdminOnly?: boolean;
  /** Not in the sidebar, only in the breadcrumb (sections). */
  hidden?: boolean;
  /**
   * A page of apps/auth/web (pages): `url` is its path there, linked with
   * a way back here (authWebUrl). The users, groups and security settings
   * are every app's.
   */
  authWeb?: boolean;
}

/**
 * Sidebar navigation: sections with their pages, at most 3 levels
 * (section → group → page). A section's url is where its breadcrumb
 * level links to; the sidebar doesn't show it.
 */
export const NAV_SECTIONS: NavItem<NavTitle, NavVisibility>[] = [
  {
    label: "home",
    url: "/",
    icon: HouseIcon,
    children: [{ label: "dashboard", url: "/", icon: LayoutDashboardIcon }]
  },
  {
    label: "sales",
    icon: BriefcaseBusinessIcon,
    children: [
      { label: "customers", url: "/customers", icon: ContactIcon },
      { label: "activities", url: "/activities", icon: ListClockIcon },
      { label: "quotations", url: "/quotations", icon: BoxDashedIcon },
      { label: "salesOrders", url: "/sales-orders", icon: PackageIcon },
      { label: "invoices", url: "/invoices", icon: ReceiptIcon }
    ]
  },
  {
    label: "products",
    url: "/products",
    icon: GroceriesIcon,
    defaultOpen: false,
    children: [
      { label: "products", url: "/products", icon: GroceriesIcon },
      { label: "uoms", url: "/uoms", icon: RulerIcon },
      { label: "uomConversions", url: "/uom-conversions", icon: ArrowRightLeftIcon }
    ]
  },
  {
    label: "account",
    url: "/account",
    children: [
      { label: "changePassword", url: "/account/password", icon: KeyRoundIcon },
      { label: "account", url: "/account", icon: UserIcon }
    ],
    hidden: true
  },
  // Admin
  {
    label: "settings",
    icon: SettingsIcon,
    adminOnly: true,
    defaultOpen: false,
    children: [
      {
        label: "sales",
        icon: BriefcaseBusinessIcon,
        children: [
          { label: "salesOrderTypes", url: "/admin/sales-order-types", icon: BoxesLinkedIcon },
          { label: "paymentTerms", url: "/payment-terms", icon: CalendarClockIcon },
          { label: "salesPriceConditions", url: "/sales-price-conditions", icon: PercentIcon },
          // Every area's conditions: those without area fields apply to all.
          { label: "priceConditions", url: "/price-conditions", icon: PercentIcon }
        ]
      },
      {
        label: "access",
        icon: KeyRoundIcon,
        children: [
          // On apps/auth/web, shared by every app.
          { label: "users", url: "/admin/users", icon: UsersIcon, authWeb: true },
          { label: "userGroups", url: "/admin/user-groups", icon: UsersRoundIcon, authWeb: true },
          { label: "securitySettings", url: "/admin/security-settings", icon: ShieldCheckIcon, authWeb: true }
        ]
      },
      {
        label: "assistant",
        icon: SparklesIcon,
        superAdminOnly: true,
        children: [
          { label: "assistantAgents", url: "/admin/assistant-agents", icon: BotIcon },
          { label: "assistantModels", url: "/admin/assistant-models", icon: CpuIcon },
          { label: "assistantProviders", url: "/admin/assistant-providers", icon: ServerIcon }
        ]
      },
      { label: "documentTemplates", url: "/document-templates", icon: FileTextIcon },
      { label: "emailTemplates", url: "/email-templates", icon: MailIcon },
      { label: "tasks", url: "/admin/tasks", icon: CalendarClockIcon }
    ]
  }
];
