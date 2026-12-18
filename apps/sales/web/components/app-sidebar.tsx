"use client";

import { PawPrint } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import {
  NavSidebar,
  NavSidebarItems,
  type NavItem,
} from "@dafne/frontend-ui/components/nav-sidebar";
import { isNavGroup, type NavNode } from "@dafne/frontend-ui/lib/nav-items";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@dafne/frontend-ui/components/sidebar";
import { authWebUrl } from "@dafne/frontend-auth";
import { NAV_SECTIONS, type NavTitle, type NavVisibility } from "@/lib/navigation";
import { useIsMobile } from "@dafne/frontend-ui/hooks/use-mobile";

/**
 * Floating sidebar with sections and their pages, minimizing to an icon
 * rail. Rendered on the server: `footer` is the signed-in user, `adminNav`
 * the admin-only sections (empty for others).
 */
export function AppSidebar({
  footer,
  adminNav,
}: {
  footer: ReactNode;
  adminNav?: ReactNode;
}) {
  const isMobile = useIsMobile();

  return (
    <NavSidebar rail linkComponent={Link} header={<Brand />} footer={footer}>
      <NavSections />
      {/** admin nav is visible only on desktop */}
      {!isMobile && adminNav}
    </NavSidebar>
  );
}

function Brand() {
  const { isMobile, setOpenMobile } = useSidebar();
  const t = useTranslations("nav");
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <SidebarMenuButton
          size="lg"
          render={
            <Link href="/" onClick={() => isMobile && setOpenMobile(false)} />
          }
        >
          <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
            <PawPrint className="size-4" />
          </div>
          <div className="flex flex-col gap-0.5 leading-none">
            <span className="font-medium">Dafne Sales</span>
            <span className="text-xs text-muted-foreground">
              {t("tagline")}
            </span>
          </div>
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

/**
 * The visible sections (`admin`: the admin-only ones), as collapsible
 * groups of pages. A server component can render it: icons can't be
 * passed as props.
 *
 * The URL (for the active page) isn't known when prerendering dynamic
 * routes such as /customers/[id], so it's read behind a Suspense boundary; until
 * then the sections show with no active page.
 */
export function NavSections({
  admin = false,
  superAdmin = false,
  authWeb,
}: {
  admin?: boolean;
  /** Also the super-admins' sections, groups and pages. */
  superAdmin?: boolean;
  /** apps/auth/web's URL and the URL to come back to, for its pages (`authWeb`); without it they're hidden. */
  authWeb?: AuthWebLinks;
}) {
  return (
    <Suspense
      fallback={<Sections admin={admin} superAdmin={superAdmin} authWeb={authWeb} pathname={null} />}
    >
      <ActiveSections admin={admin} superAdmin={superAdmin} authWeb={authWeb} />
    </Suspense>
  );
}

/** Where apps/auth/web is (AUTH_WEB_URL), and where it sends the user back (APP_URL). */
export interface AuthWebLinks {
  url: string;
  returnTo: string;
}

interface SectionsProps {
  admin: boolean;
  superAdmin: boolean;
  authWeb?: AuthWebLinks;
}

function ActiveSections(props: SectionsProps) {
  return <Sections {...props} pathname={usePathname()} />;
}

function Sections({
  admin,
  superAdmin,
  authWeb,
  pathname,
}: SectionsProps & { pathname: string | null }) {
  const t = useTranslations("nav");
  const visible = (node: NavVisibility) => (!node.superAdminOnly || superAdmin) && (!node.authWeb || !!authWeb);
  // A page's link: auth-web's pages there, with a way back here.
  const href = (node: NavVisibility & { url: string }) =>
    node.authWeb && authWeb ? authWebUrl(authWeb.url, node.url, authWeb.returnTo) : node.url;
  // A visible node, translated, without the app's fields. Section titles
  // (the top level) don't link anywhere.
  const translate = (node: NavNode<NavTitle, NavVisibility>, top = false): NavNode =>
    isNavGroup(node)
      ? {
          label: t(node.label),
          url: top ? undefined : node.url,
          icon: node.icon,
          defaultOpen: node.defaultOpen,
          children: node.children.filter(visible).map((child) => translate(child)),
        }
      : { label: t(node.label), url: href(node), icon: node.icon };
  // Same depth as NAV_SECTIONS (a NavItem[]): at most 3 levels.
  const items = NAV_SECTIONS.filter(
    (section) => !section.hidden && !!section.adminOnly === admin && visible(section),
  ).map((section) => translate(section, true)) as NavItem[];
  return <NavSidebarItems items={items} pathname={pathname} />;
}
