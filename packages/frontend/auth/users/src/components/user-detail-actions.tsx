"use client";

import {
  AppWindowIcon,
  BanIcon,
  CircleCheckIcon,
  EllipsisVerticalIcon,
  LockKeyholeIcon,
  PencilIcon,
  Trash2Icon,
} from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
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
import { Button } from "@dafne/frontend-ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@dafne/frontend-ui/components/dropdown-menu";
import { Field, FieldLabel } from "@dafne/frontend-ui/components/field";
import { Input } from "@dafne/frontend-ui/components/input";
import { Spinner } from "@dafne/frontend-ui/components/spinner";
import { banUser, deleteUser, unbanUser, type ActionError } from "../actions.ts";
import type { UserDetail } from "../types.ts";
import { UserAppsDialog } from "./user-apps.tsx";
import { TwoFactorDialog } from "./user-two-factor.tsx";

type UserRef = Pick<
  UserDetail,
  "id" | "name" | "banned" | "apps" | "twoFactorEnabled" | "twoFactorChannels" | "twoFactorTrustDevice" | "passkeys"
>;

/**
 * Actions on the user's page, in a menu: edit (`<path>/<id>/edit`), ban
 * or unban, and delete (then back to the list at `path`). The page says
 * which the admin may do (the backend checks them again): `canEdit`
 * covers editing and two-factor (yourself included), `canManage` ban,
 * unban and delete, never on yourself.
 */
export function UserDetailActions({
  user,
  path,
  canEdit,
  canManage,
}: {
  user: UserRef;
  path: string;
  canEdit: boolean;
  canManage: boolean;
}) {
  const [dialog, setDialog] = useState<"ban" | "unban" | "delete" | "twoFactor" | "apps" | null>(null);
  const t = useTranslations();
  if (!canEdit && !canManage) {
    return null;
  }
  const href = `${path}/${encodeURIComponent(user.id)}`;
  const close = () => setDialog(null);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="outline"
              size="icon-sm"
              aria-label={t("common.actionsFor", { name: user.name })}
            />
          }
        >
          <EllipsisVerticalIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {canEdit && (
            <DropdownMenuItem render={<Link href={`${href}/edit`} />}>
              <PencilIcon />
              {t("common.edit")}
            </DropdownMenuItem>
          )}
          {canEdit && (
            <DropdownMenuItem onClick={() => setDialog("twoFactor")}>
              <LockKeyholeIcon />
              {t("users.twoFactor.action")}
            </DropdownMenuItem>
          )}
          {canEdit && (
            <DropdownMenuItem onClick={() => setDialog("apps")}>
              <AppWindowIcon />
              {t("users.apps.action")}
            </DropdownMenuItem>
          )}
          {canManage && (
            <DropdownMenuItem onClick={() => setDialog(user.banned ? "unban" : "ban")}>
              {user.banned ? <CircleCheckIcon /> : <BanIcon />}
              {t(user.banned ? "users.unban.action" : "users.ban.action")}
            </DropdownMenuItem>
          )}
          {canManage && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onClick={() => setDialog("delete")}>
                <Trash2Icon />
                {t("common.delete")}
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {/* Outside the menu, which closes when an item is clicked. */}
      {dialog === "ban" && <BanUserDialog user={user} onClose={close} />}
      {dialog === "twoFactor" && <TwoFactorDialog user={user} onClose={close} />}
      {dialog === "apps" && <UserAppsDialog user={user} onClose={close} />}
      {dialog === "unban" && (
        <ConfirmDialog
          title={t("users.unban.title", { name: user.name })}
          description={t("users.unban.description")}
          confirmLabel={t("users.unban.confirm")}
          run={() => unbanUser(user.id)}
          onClose={close}
        />
      )}
      {dialog === "delete" && (
        <ConfirmDialog
          title={t("common.deleteTitle", { name: user.name })}
          description={t("users.deleteDescription")}
          confirmLabel={t("common.delete")}
          destructive
          run={() => deleteUser(user.id)}
          then={path}
          onClose={close}
        />
      )}
    </>
  );
}

/** Asks for an optional reason, then bans the user. */
function BanUserDialog({ user, onClose }: { user: UserRef; onClose: () => void }) {
  const t = useTranslations();
  const [reason, setReason] = useState("");
  return (
    <ConfirmDialog
      title={t("users.ban.title", { name: user.name })}
      description={t("users.ban.description")}
      confirmLabel={t("users.ban.confirm")}
      destructive
      run={() => banUser(user.id, reason)}
      onClose={onClose}
    >
      <Field>
        <FieldLabel htmlFor="ban-reason">{t("users.fields.banReason")}</FieldLabel>
        <Input
          id="ban-reason"
          value={reason}
          maxLength={255}
          placeholder={t("users.ban.reasonPlaceholder")}
          onChange={(e) => setReason(e.target.value)}
        />
      </Field>
    </ConfirmDialog>
  );
}

/**
 * Confirms an action and runs it, showing its error if it fails; then
 * goes to `then` (a path) or refreshes the page.
 */
function ConfirmDialog({
  title,
  description,
  confirmLabel,
  destructive,
  run,
  then,
  onClose,
  children,
}: {
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  run: () => Promise<ActionError | null>;
  then?: string;
  onClose: () => void;
  children?: ReactNode;
}) {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const t = useTranslations();
  const [pending, startTransition] = useTransition();

  const confirm = () =>
    startTransition(async () => {
      const result = await run();
      if (result) {
        setError(result.error);
        return;
      }
      onClose();
      if (then) {
        router.replace(then);
      } else {
        router.refresh();
      }
    });

  return (
    <AlertDialog open onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        {children}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>{t("common.cancel")}</AlertDialogCancel>
          <AlertDialogAction
            variant={destructive ? "destructive" : "default"}
            disabled={pending}
            onClick={confirm}
          >
            {pending && <Spinner data-icon="inline-start" />}
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
