"use client";

import { AppWindowIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Badge } from "@dafne/frontend-ui/components/badge";
import { Button } from "@dafne/frontend-ui/components/button";
import { Checkbox } from "@dafne/frontend-ui/components/checkbox";
import { Detail } from "@dafne/frontend-ui/components/detail";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@dafne/frontend-ui/components/dialog";
import { Field, FieldDescription, FieldLabel, FieldSet } from "@dafne/frontend-ui/components/field";
import { Skeleton } from "@dafne/frontend-ui/components/skeleton";
import { Spinner } from "@dafne/frontend-ui/components/spinner";
import { Switch } from "@dafne/frontend-ui/components/switch";
import { listKnownApps, setUserApps } from "../actions.ts";
import type { UserApp, UserDetail } from "../types.ts";

type AppsUser = Pick<UserDetail, "id" | "name" | "apps">;

/** The apps a user can use (app_access), with their role in each. */
export function UserAppsDetail({ user }: { user: AppsUser }) {
  const t = useTranslations("users.apps");
  const apps = user.apps ?? [];
  return (
    <Detail icon={AppWindowIcon} label={t("field")}>
      {apps.length ? (
        <span className="flex flex-wrap gap-1">
          {apps.map(({ app, role }) => (
            <Badge key={app} variant={role === "admin" ? "default" : "secondary"}>
              {role === "admin" ? t("adminOf", { app }) : app}
            </Badge>
          ))}
        </span>
      ) : (
        t("none")
      )}
    </Detail>
  );
}

/**
 * Sets the apps a user can use: one checkbox per app apps/auth/api knows
 * (APPS) or the user has, and whether they are its admin.
 */
export function UserAppsDialog({ user, onClose }: { user: AppsUser; onClose: () => void }) {
  const t = useTranslations();
  const router = useRouter();
  const [known, setKnown] = useState<string[] | null>(null);
  const [apps, setApps] = useState<UserApp[]>(user.apps ?? []);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    let active = true;
    void listKnownApps().then((result) => {
      if (!active) {
        return;
      }
      if (Array.isArray(result)) {
        setKnown(result);
      } else {
        setKnown([]);
        setError(result.error);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // The user's apps stay listed even when APPS no longer names them.
  const choices = known ? [...new Set([...known, ...(user.apps ?? []).map((a) => a.app)])].sort() : [];
  const roleOf = (app: string) => apps.find((a) => a.app === app)?.role;

  const toggle = (app: string, on: boolean) =>
    setApps((current) =>
      on ? [...current, { app, role: "user" }] : current.filter((a) => a.app !== app),
    );
  const setAdmin = (app: string, admin: boolean) =>
    setApps((current) => current.map((a) => (a.app === app ? { app, role: admin ? "admin" : "user" } : a)));

  const save = () =>
    startTransition(async () => {
      const result = await setUserApps(user.id, { apps });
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
          <DialogTitle>{t("users.apps.title")}</DialogTitle>
          <DialogDescription>{user.name}</DialogDescription>
        </DialogHeader>
        <FieldSet>
          <FieldDescription>{t("users.apps.description")}</FieldDescription>
          {known === null ? (
            <Skeleton className="h-16 w-full" />
          ) : (
            choices.map((app) => {
              const role = roleOf(app);
              return (
                <Field key={app} orientation="horizontal">
                  <Checkbox
                    id={`user-app-${app}`}
                    checked={Boolean(role)}
                    onCheckedChange={(checked) => toggle(app, checked === true)}
                  />
                  <FieldLabel htmlFor={`user-app-${app}`} className="font-normal">
                    {app}
                  </FieldLabel>
                  <span className="ml-auto flex items-center gap-2">
                    <FieldLabel htmlFor={`user-app-${app}-admin`} className="text-muted-foreground font-normal">
                      {t("users.apps.admin")}
                    </FieldLabel>
                    <Switch
                      id={`user-app-${app}-admin`}
                      aria-label={t("users.apps.role", { app })}
                      checked={role === "admin"}
                      disabled={!role}
                      onCheckedChange={(admin) => setAdmin(app, admin)}
                    />
                  </span>
                </Field>
              );
            })
          )}
        </FieldSet>
        {error && (
          <p role="alert" className="text-destructive text-sm">
            {error}
          </p>
        )}
        <DialogFooter>
          <Button variant="outline" disabled={pending} onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button disabled={pending || known === null} onClick={save}>
            {pending && <Spinner data-icon="inline-start" />}
            {t("users.apps.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
