"use client";

import { useTranslations } from "next-intl";
import { Can } from "@dafne/frontend-permissions";
import {
  CircleCheckIcon,
  CircleIcon,
  EllipsisVerticalIcon,
  HistoryIcon,
  PencilIcon,
  RotateCcwIcon,
  Trash2Icon,
} from "lucide-react";
import Link from "next/link";
import type * as React from "react";
import { useState, useTransition } from "react";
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
  CloseActivityDialog,
  DeleteActivityDialog,
  OpenActivityDialog,
  type ActivityRef,
} from "./activity-dialogs";
import { ActivityChangelogSheet } from "./activity-changelog.tsx";
import type { ActivityStatus } from "@dafne/contracts";
import { Spinner } from "@dafne/frontend-ui/components/spinner";
import { ACTIVITY_EDITABLE_STATUSES } from "../activity-status.ts";

/**
 * Actions on the activity's page: edit (open only), close or reopen (in
 * a dialog, through the state machine; offered when its `nextStatuses`
 * have them), then a menu with its history and
 * delete. Below `sm` only the menu is shown, with those actions at its
 * top: each is listed once (`steps`) and rendered both ways, and each
 * dialog once, outside.
 */
export function ActivityDetailActions({
  activity,
  path
}: {
  activity: ActivityRef & { nextStatuses: ActivityStatus[] };
  path: string;
}) {
  const [closing, setClosing] = useState(false);
  const [opening, setOpening] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [history, setHistory] = useState(false);
  const t = useTranslations();
  const href = `${path}/${encodeURIComponent(activity.id)}`;
  const [pending, startTransition] = useTransition();

  const steps: {
    key: string;
    label: string;
    icon: React.ComponentType;
    primary?: boolean;
    /** Moves the status itself (a spinner while it runs), no dialog. */
    moves?: boolean;
    onSelect: () => void;
  }[] = [];

  if (activity.status === ("open")) {
    steps.push({
      key: "open",
      label: t("activities.close.action"),
      icon: CircleCheckIcon,
      moves: true,
      primary: true,
      onSelect: () => setClosing(true),
    });
  }
  if (activity.status === "closed") {
    steps.push({
      key: "close",
      label: t("activities.open.action"),
      icon: CircleIcon,
      moves: true,
      primary: true,
      onSelect: () => setOpening(true),
    });
  }

  return (
    <>
      {ACTIVITY_EDITABLE_STATUSES.has(activity.status) && <Can I="update" a="Activity">
        <Button
          variant="outline"
          size="sm"
          className="hidden sm:inline-flex"
          nativeButton={false}
          render={<Link href={`${href}/edit`} />}>
          <PencilIcon />
          {t("common.edit")}
        </Button>
      </Can>}
      {steps.map(({ key, label, icon: Icon, primary, moves, onSelect }) => (
        <Can key={key} I="changeStatus" a="Activity">
          <Button
            key={key}
            className="hidden sm:inline-flex"
            variant={primary ? "default" : "outline"}
            size="sm"
            disabled={pending}
            onClick={onSelect}
          >
            {pending && moves ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <Icon data-icon="inline-start" />
            )}
            {label}
          </Button>
        </Can>
      ))}
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="outline"
              size="icon-sm"
              aria-label={t("common.actionsFor", { name: activity.name })}
            />
          }
        >
          <EllipsisVerticalIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {ACTIVITY_EDITABLE_STATUSES.has(activity.status) || steps.length > 0 && <DropdownMenuGroup className="sm:hidden">
            <DropdownMenuLabel>{t("common.actions")}</DropdownMenuLabel>
            {ACTIVITY_EDITABLE_STATUSES.has(activity.status) && (
              <Can I="update" a="Activity">
                <DropdownMenuItem render={<Link href={`${href}/edit`} />}>
                  <PencilIcon />
                  {t("common.edit")}
                </DropdownMenuItem>
              </Can>
            )}
            {steps.map(({ key, label, icon: Icon, onSelect }) => (
              <Can key={key} I="changeStatus" a="Activity">
                <DropdownMenuItem
                  {...(href ? { render: <Link href={href} /> } : { onClick: onSelect })}
                >
                  <Icon />
                  {label}
                </DropdownMenuItem>
              </Can>
            ))}
            {steps.length > 0 && <DropdownMenuSeparator />}
          </DropdownMenuGroup>}
          <DropdownMenuItem onClick={() => setHistory(true)}>
            <HistoryIcon />
            {t("changelog.open")}
          </DropdownMenuItem>
          <Can I="delete" a="Activity">
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              onClick={() => setDeleting(true)}
            >
              <Trash2Icon />
              {t("common.delete")}
            </DropdownMenuItem>
          </Can>
        </DropdownMenuContent>
      </DropdownMenu>
      {/* Outside the menu, which closes when an item is clicked. */}
      <ActivityChangelogSheet
        activityId={activity.id}
        open={history}
        onOpenChange={setHistory}
      />
      {closing && (
        <CloseActivityDialog activity={activity} onClose={() => setClosing(false)} />
      )}
      {opening && (
        <OpenActivityDialog activity={activity} onClose={() => setOpening(false)} />
      )}
      {deleting && (
        <DeleteActivityDialog activity={activity} path={path} onClose={() => setDeleting(false)} />
      )}
    </>
  );
}
