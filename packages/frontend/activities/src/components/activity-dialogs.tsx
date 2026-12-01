"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@dafne/frontend-ui/components/alert-dialog";
import { Spinner } from "@dafne/frontend-ui/components/spinner";
import {
  changeActivityStatus,
  deleteActivity
} from "../actions";
import { ActivityDetail } from "../types";

/*
 * The confirmation dialogs of an activity, shared by the table's row menu
 * (activity-table-actions.tsx) and the detail page's
 * (activity-detail-actions.tsx), with the status rules they follow.
 */

type ActivityStatus = ActivityDetail["status"];

export type ActivityRef = { id: number; name: string; status: ActivityStatus };

/**
 * Confirms that the activity should be closed.
 */
export function CloseActivityDialog({
  activity,
  onClose,
}: {
  activity: ActivityRef;
  onClose: () => void;
}) {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const t = useTranslations();
  const [pending, startTransition] = useTransition();

  const confirm = () =>
    startTransition(async () => {
      const result = await changeActivityStatus(activity.id, "closed");
      if ("error" in result) {
        setError(result.error);
        return;
      }
      onClose();
      router.refresh();
    });

  return (
    <AlertDialog open onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("activities.close.title")}</AlertDialogTitle>
          <AlertDialogDescription>
            {t("activities.close.description")}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>
            {t("common.cancel")}
          </AlertDialogCancel>
          <AlertDialogAction disabled={pending} onClick={confirm}>
            {pending && <Spinner data-icon="inline-start" />}
            {t("activities.close.confirm")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
/**
 * Confirms that the activity should be reopened.
 */
export function OpenActivityDialog({
  activity,
  onClose,
}: {
  activity: ActivityRef;
  onClose: () => void;
}) {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const t = useTranslations();
  const [pending, startTransition] = useTransition();

  const confirm = () =>
    startTransition(async () => {
      const result = await changeActivityStatus(activity.id, "open");
      if ("error" in result) {
        setError(result.error);
        return;
      }
      onClose();
      router.refresh();
    });

  return (
    <AlertDialog open onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("activities.open.title")}</AlertDialogTitle>
          <AlertDialogDescription>
            {t("activities.open.description")}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>
            {t("common.cancel")}
          </AlertDialogCancel>
          <AlertDialogAction disabled={pending} onClick={confirm}>
            {pending && <Spinner data-icon="inline-start" />}
            {t("activities.open.confirm")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/**
 * Confirms the deletion and runs it, then goes back to the list at `path`
 * (`then="list"`) or refreshes the current page (default).
 */
export function DeleteActivityDialog({
  activity,
  path,
  onClose,
}: {
  activity: ActivityRef;
  path: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const t = useTranslations();
  const [pending, startTransition] = useTransition();

  const confirm = () =>
    startTransition(async () => {
      const result = await deleteActivity(activity.id);
      if (result) {
        setError(result.error);
        return;
      }
      onClose();
      router.replace(path);
    });

  return (
    <AlertDialog open onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {t("common.deleteTitle", {
              name: `${t("activities.singular")} ${activity.id}`,
            })}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {t("activities.deleteDescription")}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>
            {t("common.cancel")}
          </AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={pending}
            onClick={confirm}
          >
            {pending && <Spinner data-icon="inline-start" />}
            {t("common.delete")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}