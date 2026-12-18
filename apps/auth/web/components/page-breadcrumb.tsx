"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import { Fragment, Suspense } from "react";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@dafne/frontend-ui/components/breadcrumb";
import { findNavPath } from "@dafne/frontend-ui/lib/nav-items";
import { NAV_SECTIONS } from "@/lib/navigation";
import { useReturnTo } from "@/lib/return-to";

/*
 * Breadcrumb of the current page, from the navigation, as the apps'
 * (Account › Password). Every page is in the navigation, so there are no
 * levels past it. The links keep the return URL.
 */

/** The breadcrumb, behind a Suspense boundary: the URL isn't known when prerendering. */
export function PageBreadcrumb() {
  return (
    <Suspense fallback={null}>
      <ActiveBreadcrumb />
    </Suspense>
  );
}

function ActiveBreadcrumb() {
  const pathname = usePathname();
  const { withReturnTo } = useReturnTo();
  const t = useTranslations("nav");
  const nav = findNavPath(NAV_SECTIONS, pathname);
  // A level that only repeats the next one (same url and label) is left out.
  const levels = nav.filter((node, i) => {
    const next = nav[i + 1];
    return !next || node.url !== next.url || node.label !== next.label;
  });
  if (!levels.at(-1)?.url) {
    return null;
  }

  return (
    <Breadcrumb>
      <BreadcrumbList>
        {levels.map((level, i) => {
          const last = i === levels.length - 1;
          const label = t(level.label);
          return (
            <Fragment key={`${i}:${level.url}`}>
              {i > 0 && <BreadcrumbSeparator className="hidden md:block" />}
              {/* On small screens only the current page shows. */}
              <BreadcrumbItem className={last ? undefined : "hidden md:block"}>
                {last ? (
                  <BreadcrumbPage>{label}</BreadcrumbPage>
                ) : level.url === undefined ? (
                  <span>{label}</span>
                ) : (
                  <BreadcrumbLink render={<Link href={withReturnTo(level.url)} />}>
                    {label}
                  </BreadcrumbLink>
                )}
              </BreadcrumbItem>
            </Fragment>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
