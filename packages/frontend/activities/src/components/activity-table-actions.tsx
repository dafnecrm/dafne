"use client";

import { useTranslations } from "next-intl";
import { Can } from "@dafne/frontend-permissions";
import {
  EllipsisVerticalIcon,
  EyeIcon,
  PencilIcon,
  Trash2Icon,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@dafne/frontend-ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@dafne/frontend-ui/components/dropdown-menu";
import {
  DeleteActivityDialog,
  type ActivityRef,
} from "./activity-dialogs";
import { ACTIVITY_EDITABLE_STATUSES } from "../activity-status";

/** Actions of a row of the activities table, in a menu. */
export function ActivityTableActions({
  activity,
  path
}: {
  activity: ActivityRef,
  /** Path of the app's activities list. */
  path: string
}) {

  const [deleting, setDeleting] = useState(false);
  const t = useTranslations("common");
  const href = `${path}/${encodeURIComponent(activity.id)}`;

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={t("actionsFor", { name: activity.name })}
            />
          }
        >
          <EllipsisVerticalIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuGroup>
            <DropdownMenuLabel>{t("actions")}</DropdownMenuLabel>
            <DropdownMenuItem render={<Link href={href} />}>
              <EyeIcon />
              {t("viewDetails")}
            </DropdownMenuItem>
            {ACTIVITY_EDITABLE_STATUSES.has(activity.status) && (
              <Can I="update" a="Activity">
                <DropdownMenuItem render={<Link href={`${href}/edit`} />}>
                  <PencilIcon />
                  {t("edit")}
                </DropdownMenuItem>
              </Can>
            )}

          </DropdownMenuGroup>
          <Can I="delete" a="Activity">
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              onClick={() => setDeleting(true)}
            >
              <Trash2Icon />
              {t("delete")}
            </DropdownMenuItem>
          </Can>
        </DropdownMenuContent>
      </DropdownMenu>
      {/* Outside the menu, which closes when an item is clicked. */}
      {deleting && (
        <DeleteActivityDialog
          activity={activity}
          path={path}
          onClose={() => setDeleting(false)}
        />
      )}
    </>
  );
}
