"use client";

import { FingerprintIcon, LockKeyholeIcon, MonitorCheckIcon, Trash2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { TWO_FACTOR_CHANNELS, type TwoFactorChannelId } from "@dafne/contracts";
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
import { Badge } from "@dafne/frontend-ui/components/badge";
import { Button } from "@dafne/frontend-ui/components/button";
import { Checkbox } from "@dafne/frontend-ui/components/checkbox";
import { Detail, DetailSection } from "@dafne/frontend-ui/components/detail";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@dafne/frontend-ui/components/dialog";
import { Field, FieldContent, FieldDescription, FieldLabel, FieldSet, FieldLegend } from "@dafne/frontend-ui/components/field";
import { LocalDate } from "@dafne/frontend-ui/components/local-date";
import { Spinner } from "@dafne/frontend-ui/components/spinner";
import { Switch } from "@dafne/frontend-ui/components/switch";
import { removeUserPasskey, setUserTwoFactor } from "../actions.ts";
import type { UserDetail, UserPasskey } from "../types.ts";

type TwoFactorUser = Pick<
  UserDetail,
  "id" | "name" | "twoFactorEnabled" | "twoFactorChannels" | "twoFactorTrustDevice" | "passkeys"
>;

/**
 * A user's two-factor authentication (docs/auth-two-factor.md): on or
 * off, the channels, trusted devices and the passkeys they enrolled, which
 * an admin (`canEdit`) may remove.
 */
export function UserTwoFactor({ user, canEdit }: { user: TwoFactorUser; canEdit: boolean }) {
  const t = useTranslations("users.twoFactor");
  const [removing, setRemoving] = useState<UserPasskey | null>(null);

  return (
    <DetailSection title={t("title")} groupVariant="grid">
      <Detail icon={LockKeyholeIcon} label={t("field")}>
        {user.twoFactorEnabled ? (
          <span className="flex flex-wrap items-center gap-1">
            <Badge>{t("on")}</Badge>
            {user.twoFactorChannels.map((channel) => (
              <Badge key={channel} variant="secondary">
                {t(`channel.${channel}`)}
              </Badge>
            ))}
          </span>
        ) : (
          <Badge variant="outline">{t("off")}</Badge>
        )}
      </Detail>
      <Detail icon={MonitorCheckIcon} label={t("trustedDevices")}>
        {user.twoFactorTrustDevice ? t("trustAllowed") : t("trustNotAllowed")}
      </Detail>
      <Detail icon={FingerprintIcon} label={t("passkeys")}>
        {user.passkeys.length ? (
          <ul className="flex flex-col gap-1">
            {user.passkeys.map((passkey) => (
              <li key={passkey.id} className="flex items-center gap-2">
                <span>{passkey.name || t("unnamedPasskey")}</span>
                {passkey.createdAt && (
                  <span className="text-muted-foreground text-xs font-normal">
                    <LocalDate value={passkey.createdAt} format="date" />
                  </span>
                )}
                {canEdit && (
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    aria-label={t("removePasskey")}
                    onClick={() => setRemoving(passkey)}
                  >
                    <Trash2Icon />
                  </Button>
                )}
              </li>
            ))}
          </ul>
        ) : (
          t("passkeysNone")
        )}
      </Detail>
      {removing && <RemovePasskeyDialog userId={user.id} passkey={removing} onClose={() => setRemoving(null)} />}
    </DetailSection>
  );
}

function RemovePasskeyDialog({ userId, passkey, onClose }: { userId: string; passkey: UserPasskey; onClose: () => void }) {
  const t = useTranslations();
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  return (
    <AlertDialog open onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {t("users.twoFactor.removePasskeyTitle", { name: passkey.name || t("users.twoFactor.unnamedPasskey") })}
          </AlertDialogTitle>
          <AlertDialogDescription>{t("users.twoFactor.removePasskeyDescription")}</AlertDialogDescription>
        </AlertDialogHeader>
        {error && (
          <p role="alert" className="text-destructive text-sm">
            {error}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>{t("common.cancel")}</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                const result = await removeUserPasskey(userId, passkey.id);
                if (result) {
                  setError(result.error);
                  return;
                }
                onClose();
                router.refresh();
              })
            }
          >
            {pending && <Spinner data-icon="inline-start" />}
            {t("users.twoFactor.removePasskey")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/**
 * Sets a user's 2FA: required or not, the channels (at least one) and
 * whether trusted devices are allowed.
 */
export function TwoFactorDialog({ user, onClose }: { user: TwoFactorUser; onClose: () => void }) {
  const t = useTranslations();
  const router = useRouter();
  const [enabled, setEnabled] = useState(user.twoFactorEnabled);
  const [channels, setChannels] = useState<TwoFactorChannelId[]>(user.twoFactorChannels);
  const [trustDevice, setTrustDevice] = useState(user.twoFactorTrustDevice);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const toggleChannel = (channel: TwoFactorChannelId, on: boolean) =>
    setChannels((current) =>
      on ? TWO_FACTOR_CHANNELS.filter((c) => c === channel || current.includes(c)) : current.filter((c) => c !== channel),
    );

  const save = () =>
    startTransition(async () => {
      const result = await setUserTwoFactor(user.id, { enabled, channels, trustDevice });
      if (result) {
        setError(result.error);
        return;
      }
      onClose();
      router.refresh();
    });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("users.twoFactor.title")}</DialogTitle>
          <DialogDescription>{user.name}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-5">
          <Field orientation="horizontal">
            <FieldContent>
              <FieldLabel htmlFor="two-factor-enabled">{t("users.twoFactor.enabled")}</FieldLabel>
              <FieldDescription>{t("users.twoFactor.description")}</FieldDescription>
            </FieldContent>
            <Switch id="two-factor-enabled" checked={enabled} onCheckedChange={setEnabled} />
          </Field>
          <FieldSet disabled={!enabled}>
            <FieldLegend variant="label">{t("users.twoFactor.channels")}</FieldLegend>
            <FieldDescription>{t("users.twoFactor.channelsHint")}</FieldDescription>
            {TWO_FACTOR_CHANNELS.map((channel) => (
              <Field key={channel} orientation="horizontal">
                <Checkbox
                  id={`two-factor-channel-${channel}`}
                  checked={channels.includes(channel)}
                  disabled={!enabled}
                  onCheckedChange={(checked) => toggleChannel(channel, checked === true)}
                />
                <FieldLabel htmlFor={`two-factor-channel-${channel}`} className="font-normal">
                  {t(`users.twoFactor.channel.${channel}`)}
                </FieldLabel>
              </Field>
            ))}
          </FieldSet>
          <Field orientation="horizontal">
            <FieldContent>
              <FieldLabel htmlFor="two-factor-trust">{t("users.twoFactor.allowTrust")}</FieldLabel>
              <FieldDescription>{t("users.twoFactor.allowTrustHint")}</FieldDescription>
            </FieldContent>
            <Switch
              id="two-factor-trust"
              checked={trustDevice}
              disabled={!enabled}
              onCheckedChange={setTrustDevice}
            />
          </Field>
          {error && (
            <p role="alert" className="text-destructive text-sm">
              {error}
            </p>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" disabled={pending} onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button disabled={pending || (enabled && channels.length === 0)} onClick={save}>
            {pending && <Spinner data-icon="inline-start" />}
            {t("users.twoFactor.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
