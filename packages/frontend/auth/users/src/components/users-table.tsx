"use client";

import { isGlobalAdmin } from "@dafne/contracts";
import { useCallback, useMemo } from "react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import {
  createDataTableColumnHelper,
  useDescribeFilters,
  DataTable,
} from "@dafne/frontend-data-table/table";
import { LocalDate } from "@dafne/frontend-ui/components/local-date";
import { Avatar, AvatarFallback, AvatarImage } from "@dafne/frontend-ui/components/avatar";
import { Badge } from "@dafne/frontend-ui/components/badge";
import type { ListedUser } from "../types.ts";
import type { UsersTableConfig } from "../users-table.ts";
import {
  UsersIcon
} from "lucide-react";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@dafne/frontend-ui/components/empty";
import type { TableParams } from "@dafne/frontend-data-table";
import { UserTableActions } from "./user-table-actions.tsx";

/*
 * Columns of the users table. Column ids double as the backend's sort
 * fields, so they must match `sortable` in ../users-table.ts.
 */

const col = createDataTableColumnHelper<ListedUser>();

const empty = <span className="text-muted-foreground">—</span>;

/**
 * Translated per language; memoized, so the table sees the same columns on
 * every render. Names link to `<path>/<id>`, the detail page.
 */
function useUserColumns(path: string) {
  const t = useTranslations("users");
  return useMemo(
    () =>
      col.columns([
        col.accessor("name", {
          header: t("fields.name"),
          cell: ({ row }) => {
            const user = row.original;
            return (
              <div className="flex items-center gap-2">
                <Avatar size="sm">
                  {user.image && <AvatarImage src={user.image} alt="" />}
                  <AvatarFallback>
                    {`${user.firstname?.[0] ?? ""}${user.lastname?.[0] ?? ""}`.toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <Link
                  href={`${path}/${encodeURIComponent(user.id)}`}
                  className="font-medium underline-offset-4 hover:underline"
                >
                  {user.name}
                </Link>
              </div>
            );
          },
        }),
        col.accessor("email", {
          header: t("fields.email"),
          cell: (info) => {
            const email = info.getValue();
            return email ? (
              <a
                href={`mailto:${email}`}
                className="underline-offset-4 hover:underline"
              >
                {email}
              </a>
            ) : (
              empty
            );
          },
        }),
        col.accessor("role", {
          header: t("fields.role"),
          enableSorting: false,
          cell: (info) => {
            const role = info.getValue() ?? "user";
            return (
              <Badge variant={isGlobalAdmin(role) ? "default" : "secondary"}>
                {t.has(`role.${role}` as never)
                  ? t(`role.${role}` as "role.user")
                  : role}
              </Badge>
            );
          },
        }),
        col.accessor("banned", {
          header: t("fields.status"),
          enableSorting: false,
          cell: (info) =>
            info.getValue() ? (
              <Badge variant="destructive">{t("status.banned")}</Badge>
            ) : (
              <Badge variant="outline">{t("status.active")}</Badge>
            ),
        }),
        col.accessor("createdAt", {
          header: t("fields.createdAt"),
          meta: { className: "text-right" },
          cell: (info) => (
            <LocalDate
              value={info.getValue()}
              className="text-muted-foreground"
            />
          ),
        }),
      ]),
    [t, path],
  );
}

const getRowId = (user: ListedUser) => user.id;

/** Users list; the server page passes one page of users and the app's table config. */
export function UsersTable({
  users,
  total,
  params,
  config,
}: {
  users: ListedUser[];
  total: number;
  params: TableParams;
  config: UsersTableConfig;
}) {
  const t = useTranslations("users");
  const describeFilters = useDescribeFilters();
  const columns = useUserColumns(config.path);
  // Memoized, so the table sees the same function on every render.
  const userActions = useCallback(
    (user: ListedUser) => <UserTableActions user={user} path={config.path} />,
    [config.path],
  );
  return (
    <DataTable
      columns={columns}
      data={users}
      getRowId={getRowId}
      config={config}
      rowActions={userActions}
      params={params}
      total={total}
      noun={t("noun")}
      empty={
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <UsersIcon />
            </EmptyMedia>
            <EmptyTitle>{t("empty.title")}</EmptyTitle>
            <EmptyDescription>
              {Object.keys(params.filters).length
                ? t("empty.filtered", {
                    filter: describeFilters(params.filters, config.filters),
                  })
                : t("empty.none")}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      }
    />
  );
}
