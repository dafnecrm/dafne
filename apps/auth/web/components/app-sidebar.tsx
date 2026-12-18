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
import { NAV_SECTIONS, type NavTitle } from "@/lib/navigation";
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
 * icon rail, as the apps'. `footer` is the signed-in user.
 */
export function AppSidebar({ footer }: { footer: ReactNode }) {
  return (
    <NavSidebar rail linkComponent={NavLink} header={<Brand />} footer={footer}>
      <NavSections />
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
 * The sections, as collapsible groups of pages. The URL (the active page,
 * the return URL) isn't known when prerendering, so it's read behind a
 * Suspense boundary; until then the sections show with no active page.
 */
function NavSections() {
  return (
    <Suspense fallback={<Sections pathname={null} />}>
      <ActiveSections />
    </Suspense>
  );
}

function ActiveSections() {
  const pathname = usePathname();
  const { returnTo } = useReturnTo();
  return (
    <ReturnToContext value={returnTo}>
      {returnTo && <BackToApp returnTo={returnTo} />}
      <Sections pathname={pathname} />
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

function Sections({ pathname }: { pathname: string | null }) {
  const t = useTranslations("nav");
  // Translated. Section titles (the top level) don't link anywhere.
  const translate = (node: NavNode<NavTitle>, top = false): NavNode =>
    isNavGroup(node)
      ? {
          label: t(node.label),
          url: top ? undefined : node.url,
          icon: node.icon,
          defaultOpen: node.defaultOpen,
          children: node.children.map((child) => translate(child)),
        }
      : { label: t(node.label), url: node.url, icon: node.icon };
  const items = NAV_SECTIONS.map((section) => translate(section, true)) as NavItem[];
  return <NavSidebarItems items={items} pathname={pathname} />;
}
