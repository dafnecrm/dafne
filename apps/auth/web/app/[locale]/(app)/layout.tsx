import { PawPrint } from "lucide-react";
import { Suspense, type ReactNode } from "react";
import { LeaveGuardProvider } from "@dafne/frontend-forms/leave-guard";
import { Skeleton } from "@dafne/frontend-ui/components/skeleton";
import { ThemeToggle } from "@dafne/frontend-ui/components/theme-toggle";
import { TelemetryUser } from "@dafne/frontend-logger/telemetry";
import { HeaderNav } from "@/components/header-nav";
import { UserMenu } from "@/components/user-menu";
import { requireUser } from "@/lib/session";

/** The signed-in pages: the user's apps and their account. No sidebar. */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="sticky top-0 z-20 border-b bg-background">
        <div className="mx-auto flex h-16 w-full max-w-4xl items-center gap-4 px-4">
          <span className="flex items-center gap-2 font-medium">
            <PawPrint className="size-5" />
            Dafne
          </span>
          <Suspense fallback={null}>
            <HeaderNav />
          </Suspense>
          <div className="ml-auto flex items-center gap-1">
            <ThemeToggle />
            {/* The session is read per request, so the user streams in behind a boundary. */}
            <Suspense fallback={<Skeleton className="size-8 rounded-full" />}>
              <HeaderUser />
            </Suspense>
          </div>
        </div>
      </header>
      {/* Asks before leaving a form with unsaved changes (useResetOnLeave). */}
      <LeaveGuardProvider>
        <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-4 p-4">{children}</main>
      </LeaveGuardProvider>
    </div>
  );
}

async function HeaderUser() {
  const { id, name, firstname, lastname, email, image } = await requireUser();
  return (
    <>
      {/* The browser's telemetry carries the user's id only. */}
      <TelemetryUser id={id} />
      <UserMenu user={{ name, firstname, lastname, email, image }} />
    </>
  );
}
