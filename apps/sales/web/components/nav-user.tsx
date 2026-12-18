"use client";

import {
  ChevronsUpDownIcon,
  KeyRoundIcon,
  LanguagesIcon,
  LogOutIcon,
  UserIcon,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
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
import { routing, type AppLocale } from "@/i18n/routing";
import { authClient } from "@dafne/frontend-auth/client";
import type { User } from "@/lib/session";

type NavUserProps = Pick<
  User,
  "name" | "firstname" | "lastname" | "email" | "image" | "role"
>;

/** The user's pages on the central sign-in (apps/auth/web), each coming back here. */
export interface AccountLinks {
  account: string;
  password: string;
  /** Where signing out lands. */
  signIn: string;
}

function UserAvatar({ user }: { user: NavUserProps }) {
  const initials =
    `${user.firstname[0] ?? ""}${user.lastname[0] ?? ""}`.toUpperCase();
  return (
    <Avatar>
      {user.image && <AvatarImage src={user.image} alt="" />}
      <AvatarFallback>{initials}</AvatarFallback>
    </Avatar>
  );
}

function UserText({ user, hide }: { user: NavUserProps, hide?: "email" | "role" }) {
  const t = useTranslations()
  return (
    <div className="grid flex-1 text-left text-sm leading-tight">
      <span className="truncate font-medium">{user.name}</span>
      {hide !== "email" && <span className="truncate text-xs text-muted-foreground">
        {user.email}
      </span>}
      {hide !== "role" && <span className="truncate text-xs text-muted-foreground">
        {user.role ? t(`users.role.${user.role}` as never) : ""}
      </span>}
    </div>
  );
}

/** Each language in its own language, so it's found whatever is active. */
const LANGUAGE_NAMES: Record<AppLocale, string> = {
  en: "English",
  it: "Italiano",
};

/** Saves the language for a year; the proxy reads it on every request. */
function saveLocale(locale: AppLocale) {
  document.cookie = `NEXT_LOCALE=${locale}; path=/; max-age=31536000; samesite=lax`;
}

/** Signed-in user in the sidebar footer, with the account menu. */
export function NavUser({ user, links }: { user: NavUserProps; links: AccountLinks }) {
  const { isMobile, setOpenMobile } = useSidebar();
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const t = useTranslations("account.menu");
  const locale = useLocale();

  const changeLocale = (value: AppLocale) =>
    startTransition(() => {
      saveLocale(value);
      // Renders the page again, now in the new language.
      router.refresh();
    });

  const signOut = () =>
    startTransition(async () => {
      // Ends the session on the backend (every app's) and clears its cookies,
      // then to the central sign-in, which comes back here.
      await authClient.signOut();
      window.location.assign(links.signIn);
    });

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<SidebarMenuButton size="lg" aria-label={t("label")} />}
          >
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
            <DropdownMenuItem
              // The account is on apps/auth/web: a full navigation.
              render={<a href={links.account} onClick={() => setOpenMobile(false)} />}
            >
              <UserIcon />
              {t("account")}
            </DropdownMenuItem>
            <DropdownMenuItem
              render={<a href={links.password} onClick={() => setOpenMobile(false)} />}
            >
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
            <DropdownMenuItem
              variant="destructive"
              disabled={pending}
              onClick={signOut}
            >
              {pending ? <Spinner /> : <LogOutIcon />}
              {t("signOut")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
