"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { useReturnTo } from "@/lib/return-to";

/** A link within auth-web that keeps the return URL (`?redirect=`). Needs <Suspense>. */
export function ReturnToLink({ href, ...props }: ComponentProps<typeof Link> & { href: string }) {
  const { withReturnTo } = useReturnTo();
  return <Link href={withReturnTo(href)} {...props} />;
}
