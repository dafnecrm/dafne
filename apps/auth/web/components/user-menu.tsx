"use client";

import { LanguagesIcon, LogOutIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@dafne/frontend-ui/components/avatar";
import { Button } from "@dafne/frontend-ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@dafne/frontend-ui/components/dropdown-menu";
import { Spinner } from "@dafne/frontend-ui/components/spinner";
import { authClient } from "@dafne/frontend-auth/client";
import { routing, type AppLocale } from "@/i18n/routing";
import type { User } from "@/lib/session";

type UserMenuProps = Pick<User, "name" | "firstname" | "lastname" | "email" | "image">;

/** Each language in its own language, so it's found whatever is active. */
const LANGUAGE_NAMES: Record<AppLocale, string> = {
  en: "English",
  it: "Italiano",
};

/** Saves the language for a year; the proxy reads it on every request. */
function saveLocale(locale: AppLocale) {
  document.cookie = `NEXT_LOCALE=${locale}; path=/; max-age=31536000; samesite=lax`;
}

/** The signed-in user in the header: language and sign-out. */
export function UserMenu({ user }: { user: UserMenuProps }) {
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const t = useTranslations("account.menu");
  const locale = useLocale();
  const initials = `${user.firstname[0] ?? ""}${user.lastname[0] ?? ""}`.toUpperCase();

  const changeLocale = (value: AppLocale) =>
    startTransition(() => {
      saveLocale(value);
      // Renders the page again, now in the new language.
      router.refresh();
    });

  const signOut = () =>
    startTransition(async () => {
      // Ends the session on the backend, for every app, and clears its cookies.
      await authClient.signOut();
      router.replace("/sign-in");
      router.refresh();
    });

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="ghost" size="icon" className="rounded-full" aria-label={t("label")} />}
      >
        <Avatar>
          {user.image && <AvatarImage src={user.image} alt="" />}
          <AvatarFallback>{initials}</AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-56">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="grid text-sm leading-tight text-foreground">
            <span className="truncate font-medium">{user.name}</span>
            <span className="truncate text-xs text-muted-foreground">{user.email}</span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>
            <LanguagesIcon />
            {t("language")}
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            <DropdownMenuRadioGroup
              value={locale}
              onValueChange={(value) => changeLocale(value as AppLocale)}
            >
              {routing.locales.map((value) => (
                <DropdownMenuRadioItem key={value} value={value} closeOnClick>
                  {LANGUAGE_NAMES[value]}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" disabled={pending} onClick={signOut}>
          {pending ? <Spinner /> : <LogOutIcon />}
          {t("signOut")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
