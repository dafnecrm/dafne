"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { UserIcon } from "lucide-react";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@dafne/frontend-ui/components/combobox";
import { InputGroupAddon } from "@dafne/frontend-ui/components/input-group";
import { getUserOption, searchUserOptions } from "../actions.ts";
import type { UserOption, UserRole } from "../types.ts";

/** Wait after the last keystroke before searching, so typing isn't a request per key. */
const SEARCH_DELAY_MS = 250;

/** How many matches the list shows. */
const SEARCH_LIMIT = 20;

/**
 * Picks a user by typing part of their name: apps/auth/api searches (GET
 * /users/options, through a server action) as the user types; any
 * signed-in user can use it. With `roles` it offers only the users with
 * one of those roles (e.g. ["salesrep"]); each option shows the user's
 * role. The value is the user's ID, "" when none is chosen.
 */
export function UserSelect({
  value,
  option,
  onValueChange,
  roles,
  id,
  name,
  placeholder,
  disabled,
  className,
  onBlur,
  "aria-invalid": ariaInvalid,
  "aria-label": ariaLabel,
}: {
  value: string;
  /** The value's user, when the caller has it: no lookup to name them. */
  option?: UserOption | null;
  onValueChange: (id: string) => void;
  /** Only the users with one of these roles. */
  roles?: readonly UserRole[];
  id?: string;
  name?: string;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  onBlur?: () => void;
  "aria-invalid"?: boolean;
  /** For a picker with no visible label, e.g. a table filter. */
  "aria-label"?: string;
}) {
  const t = useTranslations("users.select");
  const tRole = useTranslations("users.role");
  // A role's label; Better Auth may give several, comma-separated.
  const roleLabel = (role: string | null) =>
    (role ?? "")
      .split(",")
      .map((r) => r.trim())
      .filter(Boolean)
      .map((r) => (tRole.has(r as never) ? tRole(r as "user") : r))
      .join(", ");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<UserOption[]>([]);
  const [searching, setSearching] = useState(true);
  const [chosen, setChosen] = useState<UserOption | null>(option ?? null);
  // No search until the list is first opened: most visits never open it.
  const [opened, setOpened] = useState(false);

  // By value: a new array literal on each render mustn't search again.
  const roleList = roles?.join(",") ?? "";

  // Search when the text (or the roles) change; only the latest search lands.
  useEffect(() => {
    if (!opened) {
      return;
    }
    let current = true;
    const timer = setTimeout(
      () =>
        searchUserOptions({
          search: query,
          roles: roleList ? (roleList.split(",") as UserRole[]) : undefined,
          limit: SEARCH_LIMIT,
        })
          .then(
            (list) => current && setResults(list),
            () => current && setResults([]),
          )
          .finally(() => current && setSearching(false)),
      query ? SEARCH_DELAY_MS : 0,
    );
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [query, roleList, opened]);

  // A value set from outside (e.g. editing an activity): load the name.
  useEffect(() => {
    if (!value || chosen?.id === value) {
      return;
    }
    let current = true;
    getUserOption(value).then(
      (user) => current && setChosen(user),
      () => {},
    );
    return () => {
      current = false;
    };
  }, [value, chosen]);

  const selected = value && chosen?.id === value ? chosen : null;

  return (
    <Combobox
      items={results}
      // The backend already filtered them.
      filter={null}
      onOpenChange={(open) => open && setOpened(true)}
      value={selected}
      onValueChange={(user: UserOption | null) => {
        setChosen(user);
        onValueChange(user ? user.id : "");
      }}
      onInputValueChange={(text) => {
        setQuery(text);
        setSearching(true);
      }}
      itemToStringLabel={(user: UserOption) => user.name}
      isItemEqualToValue={(a: UserOption, b: UserOption) => a.id === b.id}
      name={name}
      disabled={disabled}
    >
      <ComboboxInput
        id={id}
        placeholder={placeholder ?? t("placeholder")}
        className={className}
        disabled={disabled}
        aria-invalid={ariaInvalid}
        aria-label={ariaLabel}
        showClear
        onBlur={onBlur}
      >
        <InputGroupAddon>
          <UserIcon />
        </InputGroupAddon>
      </ComboboxInput>
      <ComboboxContent>
        <ComboboxEmpty>{searching ? t("loading") : t("none")}</ComboboxEmpty>
        <ComboboxList>
          {(user: UserOption) => (
            <ComboboxItem key={user.id} value={user}>
              <span className="truncate">{user.name}</span>
              {user.role && (
                <span className="ml-auto shrink-0 text-xs text-muted-foreground">
                  {roleLabel(user.role)}
                </span>
              )}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}
