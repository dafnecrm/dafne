"use client";

import { ArrowLeftIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@dafne/frontend-ui/components/button";
import { cn } from "@dafne/frontend-ui/lib/utils";
import { CONTINUE_PATH, useReturnTo } from "@/lib/return-to";

const LINKS = [
  { href: "/", label: "apps" },
  { href: "/account", label: "account" },
  { href: "/account/password", label: "password" },
] as const;

/**
 * The account's pages, keeping the return URL, and the way back to the
 * app that sent the user here (through /continue, which checks it).
 * Needs <Suspense>.
 */
export function HeaderNav() {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const { returnTo, withReturnTo } = useReturnTo();

  return (
    <nav className="flex flex-wrap items-center gap-1">
      {returnTo && (
        <Button
          variant="outline"
          size="sm"
          className="mr-2"
          nativeButton={false}
          // A full navigation: the app is on another origin.
          render={<a href={withReturnTo(CONTINUE_PATH)} />}
        >
          <ArrowLeftIcon data-icon="inline-start" />
          {t("back")}
        </Button>
      )}
      {LINKS.map(({ href, label }) => (
        <Button
          key={href}
          variant="ghost"
          size="sm"
          nativeButton={false}
          className={cn(pathname === href && "bg-muted")}
          render={<Link href={withReturnTo(href)} />}
        >
          {t(label)}
        </Button>
      ))}
    </nav>
  );
}
