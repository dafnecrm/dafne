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
import { changeSalesOrderStatus, deleteSalesOrder } from "../actions.ts";
import { SalesOrderStatus } from "@dafne/contracts";

/*
 * The confirmation dialogs of a sales order, shared by the table's row menu
 * (sales-order-table-actions.tsx) and the detail page's
 * (sales-order-detail-actions.tsx).
 */

export type SalesOrderRef = { id: number, status: SalesOrderStatus };

/**
 * Confirms the deletion and runs it, then goes back to the list at `path`
 * (`then="list"`) or refreshes the current page (default).
 */
export function DeleteSalesOrderDialog({
  salesOrder,
  path,
  then = "refresh",
  onClose,
}: {
  salesOrder: SalesOrderRef;
  path: string;
  then?: "list" | "refresh";
  onClose: () => void;
}) {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const t = useTranslations();
  const [pending, startTransition] = useTransition();

  const confirm = () =>
    startTransition(async () => {
      const result = await deleteSalesOrder(salesOrder.id);
      if (result) {
        setError(result.error);
        return;
      }
      onClose();
      if (then === "list") {
        router.replace(path);
      } else {
        router.refresh();
      }
    });

  return (
    <AlertDialog open onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {t("common.deleteTitle", {
              name: `${t("salesOrders.singular")} ${salesOrder.id}`,
            })}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {t("salesOrders.deleteDescription")}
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

/**
 * Confirms that sales order is ready to be processed and can be opened.
 */
export function OpenSalesOrderDialog({
  salesOrder,
  onClose,
}: {
  salesOrder: SalesOrderRef;
  onClose: () => void;
}) {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const t = useTranslations();
  const [pending, startTransition] = useTransition();

  const confirm = () =>
    startTransition(async () => {
      const result = await changeSalesOrderStatus(salesOrder.id, "open");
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
          <AlertDialogTitle>{t("salesOrders.open.title")}</AlertDialogTitle>
          <AlertDialogDescription>
            {t("salesOrders.open.description")}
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
            {t("salesOrders.open.confirm")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/**
 * Confirms that the sales order is completed (all items are ready to be delivered) 
 * and invoice can be created.
 */
export function CompleteSalesOrderDialog({
  salesOrder,
  onClose,
}: {
  salesOrder: SalesOrderRef;
  onClose: () => void;
}) {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const t = useTranslations();
  const [pending, startTransition] = useTransition();

  const confirm = () =>
    startTransition(async () => {
      const result = await changeSalesOrderStatus(salesOrder.id, "completed");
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
          <AlertDialogTitle>{t("salesOrders.complete.title")}</AlertDialogTitle>
          <AlertDialogDescription>
            {t("salesOrders.complete.description")}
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
            {t("salesOrders.complete.confirm")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}