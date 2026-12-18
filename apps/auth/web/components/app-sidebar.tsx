"use client";

import { ArrowLeftIcon, PawPrint } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import { createContext, Suspense, useContext, type ComponentProps, type ReactNode } from "react";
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
import { NAV_SECTIONS, type NavTitle, type NavVisibility } from "@/lib/navigation";
import { CONTINUE_PATH, useReturnTo, withReturnTo } from "@/lib/return-to";

/**
 * The return URL (`?redirect=`) the sidebar's links keep. Given once the
 * URL is known (behind <Suspense>); until then the links have none.
 */
const ReturnToContext = createContext<string | null>(null);

/** The sidebar's links: Next's `Link`, keeping the return URL. */
function NavLink({ href, ...props }: ComponentProps<typeof Link> & { href: string }) {
  return <Link href={withReturnTo(href, useContext(ReturnToContext))} {...props} />;
}

/**
 * Floating sidebar with the sections and their pages, minimizing to an
 * icon rail, as the apps'. Rendered on the server: `footer` is the
 * signed-in user, `adminNav` the admin-only sections (empty for others).
 */
export function AppSidebar({ footer, adminNav }: { footer: ReactNode; adminNav?: ReactNode }) {
  return (
    <NavSidebar rail linkComponent={NavLink} header={<Brand />} footer={footer}>
      <NavSections />
      {adminNav}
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
          render={<NavLink href="/" onClick={() => isMobile && setOpenMobile(false)} />}
        >
          <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
            <PawPrint className="size-4" />
          </div>
          <div className="flex flex-col gap-0.5 leading-none">
            <span className="font-medium">Dafne</span>
            <span className="text-xs text-muted-foreground">{t("tagline")}</span>
          </div>
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

/**
 * The visible sections (`admin`: the admin-only ones, else the others), as
 * collapsible groups of pages. A server component can render it: icons
 * can't be passed as props. The URL (the active page, the return URL)
 * isn't known when prerendering, so it's read behind a Suspense boundary;
 * until then the sections show with no active page.
 */
export function NavSections({ admin = false }: { admin?: boolean }) {
  return (
    <Suspense fallback={<Sections admin={admin} pathname={null} />}>
      <ActiveSections admin={admin} />
    </Suspense>
  );
}

function ActiveSections({ admin }: { admin: boolean }) {
  const pathname = usePathname();
  const { returnTo } = useReturnTo();
  return (
    <ReturnToContext value={returnTo}>
      {/* Once, above everyone's sections. */}
      {returnTo && !admin && <BackToApp returnTo={returnTo} />}
      <Sections admin={admin} pathname={pathname} />
    </ReturnToContext>
  );
}

/** Back to the app that sent the user here, through /continue (which checks it). */
function BackToApp({ returnTo }: { returnTo: string }) {
  const t = useTranslations("nav");
  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        tooltip={t("back")}
        // A full navigation: the app is on another origin.
        render={<a href={withReturnTo(CONTINUE_PATH, returnTo)} />}
      >
        <ArrowLeftIcon />
        <span>{t("back")}</span>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

function Sections({ admin, pathname }: { admin: boolean; pathname: string | null }) {
  const t = useTranslations("nav");
  // Translated, without the app's fields. Section titles (the top level)
  // don't link anywhere.
  const translate = (node: NavNode<NavTitle, NavVisibility>, top = false): NavNode =>
    isNavGroup(node)
      ? {
          label: t(node.label),
          url: top ? undefined : node.url,
          icon: node.icon,
          defaultOpen: node.defaultOpen,
          children: node.children.map((child) => translate(child)),
        }
      : { label: t(node.label), url: node.url, icon: node.icon };
  const items = NAV_SECTIONS.filter((section) => !!section.adminOnly === admin).map((section) =>
    translate(section, true),
  ) as NavItem[];
  return <NavSidebarItems items={items} pathname={pathname} />;
}
