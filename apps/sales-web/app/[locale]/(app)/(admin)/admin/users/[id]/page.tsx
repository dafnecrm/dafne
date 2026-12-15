import { getTranslations } from "next-intl/server";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { isSuperAdmin as isSuperAdminRole } from "@dafne/contracts";
import {
  PageContent,
  PageContentAction,
  PageContentBody,
  PageContentDescription,
  PageContentHeader,
  PageContentBack,
  PageContentTitle,
} from "@dafne/frontend-ui/components/page-content";
import { BreadcrumbLabel } from "@/components/page-breadcrumb";
import { Avatar, AvatarFallback, AvatarImage } from "@dafne/frontend-ui/components/avatar";
import { Skeleton } from "@dafne/frontend-ui/components/skeleton";
import { BackendError } from "@dafne/frontend-api";
import { isAdmin, isSuperAdmin, requireUser } from "@/lib/session";
import { NotAllowed } from "@dafne/frontend-users/components/not-allowed";
import { UserChangelogButton } from "@dafne/frontend-users/components/user-changelog";
import { UserDetailActions } from "@dafne/frontend-users/components/user-detail-actions";
import { UserDetails } from "@dafne/frontend-users/components/user-detail";
import { getUser } from "@dafne/frontend-users/server";
import { usersTable } from "@/lib/users-table";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("users");
  return { title: t("singular") };
}

export default function UserPage({
  params,
}: PageProps<"/[locale]/admin/users/[id]">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <UserProfile params={params} />
    </Suspense>
  );
}

/** Checks the role and fetches the user: name and avatar, then the details. */
async function UserProfile({
  params,
}: Pick<PageProps<"/[locale]/admin/users/[id]">, "params">) {
  const t = await getTranslations("users");
  const me = await requireUser();
  if (!isAdmin(me)) {
    return <NotAllowed>{t("notAllowed.detail")}</NotAllowed>;
  }

  const { id } = await params;
  let user;
  try {
    user = await getUser(id);
  } catch (error) {
    if (error instanceof BackendError && error.status === 404) {
      notFound();
    }
    // The backend checks the role too (e.g. it changed since sign-in).
    if (error instanceof BackendError && error.status === 403) {
      return <NotAllowed>{t("notAllowed.detail")}</NotAllowed>;
    }
    throw error;
  }

  // Only a super-admin changes a super-admin, and nobody bans or deletes
  // themselves (the backend checks both too).
  const canEdit = isSuperAdmin(me) || !isSuperAdminRole(user.role);
  const canManage = canEdit && user.id !== me.id;
  const initials =
    `${user.firstname?.[0] ?? ""}${user.lastname?.[0] ?? ""}`.toUpperCase();

  return (
    <PageContent>
      <BreadcrumbLabel
        href={`${usersTable.path}/${encodeURIComponent(user.id)}`}
        label={user.name}
      />
      <PageContentHeader>
        <div className="flex min-w-0 items-center gap-3">
          <PageContentBack
            label={t("all")}
            render={<Link href={usersTable.path} />}
          />
          <Avatar size="lg">
            {user.image && <AvatarImage src={user.image} alt="" />}
            <AvatarFallback>{initials}</AvatarFallback>
          </Avatar>
          <div className="flex min-w-0 flex-col gap-1">
            <PageContentTitle className="max-sm:truncate">{user.name}</PageContentTitle>
            <PageContentDescription>{user.email}</PageContentDescription>
          </div>
        </div>
        <PageContentAction className="flex gap-2">
          <UserChangelogButton userId={user.id} />
          <UserDetailActions
            user={user}
            path={usersTable.path}
            canEdit={canEdit}
            canManage={canManage}
          />
        </PageContentAction>
      </PageContentHeader>

      <PageContentBody>
        <UserDetails user={user} canEdit={canEdit} />
      </PageContentBody>
    </PageContent>
  );
}
