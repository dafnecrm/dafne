"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { TWO_FACTOR_CODE_TTL_MAX, TWO_FACTOR_CODE_TTL_MIN } from "@dafne/contracts";
import { Button } from "@dafne/frontend-ui/components/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@dafne/frontend-ui/components/field";
import { Input } from "@dafne/frontend-ui/components/input";
import { LocalDate } from "@dafne/frontend-ui/components/local-date";
import { Spinner } from "@dafne/frontend-ui/components/spinner";
import { saveSecuritySettings } from "../actions.ts";
import type { SecuritySettings } from "../types.ts";

/** The sign-in's security settings (global admins): the emailed code's validity. */
export function SecuritySettingsForm({ settings }: { settings: SecuritySettings }) {
  const t = useTranslations("users.securitySettings");
  const [saved, setSaved] = useState(settings);
  const [minutes, setMinutes] = useState(String(settings.twoFactorCodeTtlMinutes));
  const [error, setError] = useState<string>();
  const [done, setDone] = useState(false);
  const [pending, startTransition] = useTransition();

  const value = Number(minutes);
  const valid = Number.isInteger(value) && value >= TWO_FACTOR_CODE_TTL_MIN && value <= TWO_FACTOR_CODE_TTL_MAX;

  return (
    <form
      className="max-w-md"
      onSubmit={(e) => {
        e.preventDefault();
        setDone(false);
        startTransition(async () => {
          const result = await saveSecuritySettings({ twoFactorCodeTtlMinutes: value });
          if ("error" in result) {
            setError(result.error);
            return;
          }
          setError(undefined);
          setSaved(result);
          setDone(true);
        });
      }}
    >
      <FieldGroup>
        <Field data-invalid={!valid || !!error}>
          <FieldLabel htmlFor="code-ttl">{t("codeTtl")}</FieldLabel>
          <Input
            id="code-ttl"
            type="number"
            inputMode="numeric"
            min={TWO_FACTOR_CODE_TTL_MIN}
            max={TWO_FACTOR_CODE_TTL_MAX}
            step={1}
            value={minutes}
            aria-invalid={!valid}
            onChange={(e) => {
              setMinutes(e.target.value);
              setDone(false);
            }}
          />
          <FieldDescription>{t("codeTtlHint")}</FieldDescription>
          {error && <FieldError>{error}</FieldError>}
        </Field>
        <div className="flex items-center gap-3">
          <Button type="submit" disabled={!valid || pending}>
            {pending && <Spinner data-icon="inline-start" />}
            {t("save")}
          </Button>
          {done && <span className="text-muted-foreground text-sm">{t("saved")}</span>}
        </div>
        {saved.updatedAt && saved.updatedBy && (
          <p className="text-muted-foreground text-sm">
            {t.rich("lastChange", {
              date: () => <LocalDate value={saved.updatedAt!} format="dateTime" />,
              name: saved.updatedBy.name,
            })}
          </p>
        )}
      </FieldGroup>
    </form>
  );
}
