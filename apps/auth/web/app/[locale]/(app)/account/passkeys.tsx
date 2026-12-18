"use client";

import { FingerprintIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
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
import { DetailSection } from "@dafne/frontend-ui/components/detail";
import { Field, FieldLabel } from "@dafne/frontend-ui/components/field";
import { Input } from "@dafne/frontend-ui/components/input";
import { LocalDate } from "@dafne/frontend-ui/components/local-date";
import { Spinner } from "@dafne/frontend-ui/components/spinner";
import { authClient, useAuthErrorMessage } from "@dafne/frontend-auth/client";

type Passkey = { id: string; name?: string | null; createdAt?: Date | string | null };

/**
 * The user's passkeys, a second factor at sign-in
 * (docs/auth-two-factor.md): list, add (the browser asks for the
 * fingerprint, face or PIN) and delete. Shown when the admins allow the
 * passkey channel; apps/auth/api checks it again.
 */
export function Passkeys() {
  const t = useTranslations("account.passkeys");
  const tCommon = useTranslations("common");
  const authErrorMessage = useAuthErrorMessage();
  const { data, isPending, refetch } = authClient.useListPasskeys();
  const [name, setName] = useState("");
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string>();
  const [deleting, setDeleting] = useState<Passkey | null>(null);
  const passkeys = (data ?? []) as Passkey[];

  const add = async () => {
    setError(undefined);
    setAdding(true);
    const result = await authClient.passkey.addPasskey({ name: name.trim() || undefined });
    setAdding(false);
    if (result?.error) {
      setError("code" in result.error ? authErrorMessage(result.error) : t("failed"));
      return;
    }
    setName("");
    refetch();
  };

  return (
    <DetailSection title={t("title")} groupClassName="flex flex-col gap-4">
      <p className="text-muted-foreground text-sm">{t("description")}</p>
      {isPending ? (
        <Spinner />
      ) : passkeys.length ? (
        <ul className="flex flex-col divide-y rounded-lg border">
          {passkeys.map((passkey) => (
            <li key={passkey.id} className="flex items-center gap-3 px-3 py-2">
              <FingerprintIcon className="text-muted-foreground size-4 shrink-0" />
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-medium">{passkey.name || t("unnamed")}</span>
                {passkey.createdAt && (
                  <span className="text-muted-foreground text-xs">
                    {t("added")} <LocalDate value={String(passkey.createdAt)} format="dateTime" />
                  </span>
                )}
              </div>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={t("delete")}
                onClick={() => setDeleting(passkey)}
              >
                <Trash2Icon />
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground text-sm">{t("none")}</p>
      )}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <Field className="flex-1">
          <FieldLabel htmlFor="passkey-name">{t("name")}</FieldLabel>
          <Input
            id="passkey-name"
            value={name}
            maxLength={100}
            placeholder={t("namePlaceholder")}
            onChange={(e) => setName(e.target.value)}
          />
        </Field>
        <Button onClick={add} disabled={adding}>
          {adding ? <Spinner data-icon="inline-start" /> : <PlusIcon />}
          {adding ? t("adding") : t("add")}
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}
      {deleting && (
        <AlertDialog open onOpenChange={(open) => !open && setDeleting(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{t("deleteTitle", { name: deleting.name || t("unnamed") })}</AlertDialogTitle>
              <AlertDialogDescription>{t("deleteDescription")}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{tCommon("cancel")}</AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                onClick={async () => {
                  const { error } = await authClient.passkey.deletePasskey({ id: deleting.id });
                  setDeleting(null);
                  if (error) {
                    setError(t("failed"));
                    return;
                  }
                  refetch();
                }}
              >
                {t("delete")}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </DetailSection>
  );
}
