import type { UserInfo } from "@dafne/contracts";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@dafne/frontend-ui/components/hover-card";
import { useTranslations } from "next-intl";

/** A user's name, with their email and role below (`hide` leaves them out). */
export function UserText({
  user,
  hide,
}: {
  user: UserInfo | null;
  hide?: ("email" | "role")[];
}) {
  const t = useTranslations();
  return (
    <div className="grid flex-1 text-left text-sm leading-tight">
      <span className="truncate font-medium">{user?.name ?? "—"}</span>
      {!hide?.includes("email") && user?.email && (
        <span className="truncate text-xs text-muted-foreground">
          <a href={`mailto:${user.email}`} className="hover:underline">
            {user.email}
          </a>
        </span>
      )}
      {!hide?.includes("role") && (
        <span className="truncate text-xs text-muted-foreground">
          {user?.role ? t(`users.role.${user.role}` as never) : ""}
        </span>
      )}
    </div>
  );
}

/** A user's name; hovering it shows their email and role. "—" without a user. */
export function UserHoverCard({ user }: { user?: UserInfo | null }) {
  if (!user) {
    return "—";
  }
  return (
    <HoverCard>
      <HoverCardTrigger>{user.name}</HoverCardTrigger>
      <HoverCardContent>
        <UserText user={user} />
      </HoverCardContent>
    </HoverCard>
  );
}
