import { Suspense, type CSSProperties, type ReactNode } from "react";
import { LeaveGuardProvider } from "@dafne/frontend-forms/leave-guard";
import { TelemetryUser } from "@dafne/frontend-logger/telemetry";
import { Separator } from "@dafne/frontend-ui/components/separator";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@dafne/frontend-ui/components/sidebar";
import { Skeleton } from "@dafne/frontend-ui/components/skeleton";
import { ThemeToggle } from "@dafne/frontend-ui/components/theme-toggle";
import { AppSidebar, NavSections } from "@/components/app-sidebar";
import { NavUser } from "@/components/nav-user";
import { BreadcrumbProvider, PageBreadcrumb } from "@/components/page-breadcrumb";
import { userAppLinks } from "@dafne/frontend-auth";
import { APP_URLS, COOKIE_DOMAIN } from "@dafne/frontend-api/server";
import { getCurrentUser, isAdmin, requireUser } from "@/lib/session";

/**
 * The signed-in pages (the user's apps, their account; the users, groups
 * and security settings for admins), laid out as the apps'.
 */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <SidebarProvider style={{ "--sidebar-width": "19rem" } as CSSProperties}>
      <AppSidebar
        adminNav={
          <Suspense fallback={null}>
            <AdminNav />
          </Suspense>
        }
        footer={
          // The session is read per request, so the user streams in behind a boundary.
          <Suspense fallback={<UserSkeleton />}>
            <SidebarUser />
          </Suspense>
        }
      />
      <SidebarInset>
        {/* Pages name their level of the breadcrumb (<BreadcrumbLabel>). */}
        <BreadcrumbProvider>
          {/* Stays on top while the page scrolls under it. */}
          <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center gap-2 rounded-t-[inherit] bg-background px-4">
            <SidebarTrigger className="-ml-1" />
            <Separator
              orientation="vertical"
              className="mr-2 data-vertical:h-4 data-vertical:self-auto"
            />
            <PageBreadcrumb />
            <div className="ml-auto flex items-center gap-1">
              <ThemeToggle />
            </div>
          </header>
          {/* Asks before leaving a form with unsaved changes (useResetOnLeave). */}
          <LeaveGuardProvider>
            <div className="flex flex-1 flex-col gap-4 p-4 pt-0">{children}</div>
          </LeaveGuardProvider>
        </BreadcrumbProvider>
      </SidebarInset>
    </SidebarProvider>
  );
}

// Not SidebarMenuSkeleton: its random width breaks prerendering.
function UserSkeleton() {
  return (
    <div className="flex h-12 items-center gap-2 p-2 group-data-[collapsible=icon]:p-0">
      <Skeleton className="size-8 shrink-0 rounded-lg" />
      <div className="grid flex-1 gap-1.5 group-data-[collapsible=icon]:hidden">
        <Skeleton className="h-3.5 w-24" />
        <Skeleton className="h-3 w-32" />
      </div>
    </div>
  );
}

/** Admin-only sidebar sections (global admins); nothing for other users. */
async function AdminNav() {
  if (!isAdmin(await getCurrentUser())) {
    return null;
  }
  return <NavSections admin />;
}

async function SidebarUser() {
  const user = await requireUser();
  const { id, name, firstname, lastname, email, image, role } = user;
  return (
    <>
      {/* The browser's telemetry carries the user's id only. */}
      <TelemetryUser id={id} />
      <NavUser
        user={{ name, firstname, lastname, email, image, role }}
        apps={userAppLinks(user, APP_URLS)}
        cookieDomain={COOKIE_DOMAIN}
      />
    </>
  );
}
