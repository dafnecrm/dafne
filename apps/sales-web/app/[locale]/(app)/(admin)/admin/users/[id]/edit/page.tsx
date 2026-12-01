import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { isSuperAdmin as isSuperAdminRole } from "@dafne/contracts";
import { BackendError } from "@dafne/frontend-api";
import {
  PageContent,
  PageContentBody,
  PageContentDescription,
  PageContentHeader,
  PageContentTitle,
} from "@dafne/frontend-ui/components/page-content";
import { Skeleton } from "@dafne/frontend-ui/components/skeleton";
import { NotAllowed } from "@dafne/frontend-users/components/not-allowed";
import { UserEditForm } from "@dafne/frontend-users/components/user-edit-form";
import { getUser } from "@dafne/frontend-users/server";
import { BreadcrumbLabel } from "@/components/page-breadcrumb";
import { isAdmin, isSuperAdmin, requireUser } from "@/lib/session";
import { usersTable } from "@/lib/users-table";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("users");
  return { title: t("editMeta") };
}

export default function EditUserPage({
  params,
}: PageProps<"/[locale]/admin/users/[id]/edit">) {
  return (
    <Suspense fallback={<Skeleton className="h-72 w-full" />}>
      <EditUser params={params} />
    </Suspense>
  );
}

/** The form for admins; only a super-admin edits a super-admin (the backend checks both again). */
async function EditUser({
  params,
}: Pick<PageProps<"/[locale]/admin/users/[id]/edit">, "params">) {
  const t = await getTranslations();
  const me = await requireUser();
  if (!isAdmin(me)) {
    return <NotAllowed>{t("users.notAllowed.edit")}</NotAllowed>;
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
      return <NotAllowed>{t("users.notAllowed.edit")}</NotAllowed>;
    }
    throw error;
  }
  if (isSuperAdminRole(user.role) && !isSuperAdmin(me)) {
    return <NotAllowed>{t("users.notAllowed.edit")}</NotAllowed>;
  }

  return (
    <PageContent>
      <BreadcrumbLabel
        href={`${usersTable.path}/${encodeURIComponent(user.id)}`}
        label={user.name}
      />
      <PageContentHeader>
        <PageContentTitle>
          {t("common.editTitle", { name: user.name })}
        </PageContentTitle>
        <PageContentDescription>{t("users.editDescription")}</PageContentDescription>
      </PageContentHeader>
      <PageContentBody>
        <UserEditForm
          user={user}
          canGrantSuperAdmin={isSuperAdmin(me)}
          path={usersTable.path}
        />
      </PageContentBody>
    </PageContent>
  );
}
