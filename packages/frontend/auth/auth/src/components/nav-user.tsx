"use client";

import {
  ChevronsUpDownIcon,
  KeyRoundIcon,
  LanguagesIcon,
  LogOutIcon,
  UserIcon,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@dafne/frontend-ui/components/avatar";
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
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@dafne/frontend-ui/components/sidebar";
import { Spinner } from "@dafne/frontend-ui/components/spinner";
import { authClient, type User } from "../client.ts";
import { localeCookieWrites } from "../cookies.ts";

/** The user in the menu; `role` is optional (shown with `users.role.*`). */
export type NavUserUser = Pick<User, "name" | "firstname" | "lastname" | "email" | "image"> &
  Partial<Pick<User, "role">>;

/** The account's pages and where signing out lands (`accountUrl`, `passwordUrl`, `signInUrl`). */
export interface AccountLinks {
  account: string;
  password: string;
  /** Where signing out lands. */
  signIn: string;
}

export interface NavUserProps {
  user: NavUserUser;
  links: AccountLinks;
  /** The app's languages (`routing.locales`), for the language menu. */
  locales: readonly string[];
  /**
   * The apps' parent domain (COOKIE_DOMAIN, `@dafne/frontend-api/server`):
   * the language is saved for every app under it. Empty: this host only.
   */
  cookieDomain?: string;
  /**
   * The links are pages of this app (apps/auth/web): client navigation, and
   * signing out stays in the app. Otherwise (the other apps) they are on
   * apps/auth/web, another origin: full navigations.
   */
  internal?: boolean;
}

function UserAvatar({ user }: { user: NavUserUser }) {
  const initials = `${user.firstname[0] ?? ""}${user.lastname[0] ?? ""}`.toUpperCase();
  return (
    <Avatar>
      {user.image && <AvatarImage src={user.image} alt="" />}
      <AvatarFallback>{initials}</AvatarFallback>
    </Avatar>
  );
}

function UserText({ user, hide }: { user: NavUserUser; hide: "email" | "role" }) {
  const t = useTranslations();
  return (
    <div className="grid flex-1 text-left text-sm leading-tight">
      <span className="truncate font-medium">{user.name}</span>
      {hide !== "email" && (
        <span className="truncate text-xs text-muted-foreground">{user.email}</span>
      )}
      {hide !== "role" && user.role && (
        <span className="truncate text-xs text-muted-foreground">
          {t(`users.role.${user.role}` as never)}
        </span>
      )}
    </div>
  );
}

/** Each language in its own language, so it's found whatever is active. */
const LANGUAGE_NAMES: Record<string, string> = {
  en: "English",
  it: "Italiano",
};

function languageName(locale: string) {
  return LANGUAGE_NAMES[locale] ?? new Intl.DisplayNames([locale], { type: "language" }).of(locale) ?? locale;
}

/** Saves the language for a year; the proxies read it on every request. */
function saveLocale(locale: string, cookieDomain?: string) {
  for (const cookie of localeCookieWrites(locale, cookieDomain)) {
    document.cookie = cookie;
  }
}

/**
 * Signed-in user in the sidebar footer, with the account menu (account,
 * password, language, sign out). Texts: the app's `account.menu.*`.
 */
export function NavUser({ user, links, locales, cookieDomain, internal = false }: NavUserProps) {
  const { isMobile, setOpenMobile } = useSidebar();
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const t = useTranslations("account.menu");
  const locale = useLocale();

  const changeLocale = (value: string) =>
    startTransition(() => {
      saveLocale(value, cookieDomain);
      // Renders the page again, now in the new language.
      router.refresh();
    });

  const signOut = () =>
    startTransition(async () => {
      // Ends the session on the backend (every app's) and clears its cookies.
      await authClient.signOut();
      if (internal) {
        router.replace(links.signIn);
        router.refresh();
      } else {
        // The central sign-in, which comes back here.
        window.location.assign(links.signIn);
      }
    });

  const closeMobile = () => setOpenMobile(false);
  const link = (href: string) =>
    internal ? <Link href={href} onClick={closeMobile} /> : <a href={href} onClick={closeMobile} />;

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger render={<SidebarMenuButton size="lg" aria-label={t("label")} />}>
            <UserAvatar user={user} />
            <UserText user={user} hide="email" />
            <ChevronsUpDownIcon className="ml-auto" />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            side={isMobile ? "bottom" : "right"}
            align="end"
            sideOffset={4}
            className="w-(--anchor-width) min-w-56"
          >
            <DropdownMenuGroup>
              <DropdownMenuLabel className="flex items-center gap-2 p-1.5 text-foreground">
                <UserAvatar user={user} />
                <UserText user={user} hide="role" />
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem render={link(links.account)}>
              <UserIcon />
              {t("account")}
            </DropdownMenuItem>
            <DropdownMenuItem render={link(links.password)}>
              <KeyRoundIcon />
              {t("changePassword")}
            </DropdownMenuItem>
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>
                <LanguagesIcon />
                {t("language")}
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent>
                <DropdownMenuRadioGroup
                  value={locale}
                  onValueChange={(value) => changeLocale(value as string)}
                >
                  {locales.map((value) => (
                    <DropdownMenuRadioItem key={value} value={value} closeOnClick>
                      {languageName(value)}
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
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
