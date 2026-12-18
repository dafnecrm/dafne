"use client";

import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { Button } from "@dafne/frontend-ui/components/button";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@dafne/frontend-ui/components/card";
import { Spinner } from "@dafne/frontend-ui/components/spinner";
import { authClient } from "@dafne/frontend-auth/client";

/** "You can't use this app", with a way to sign in as someone else. */
export function NoAccess({ email, signInUrl }: { email: string; signInUrl: string }) {
  const t = useTranslations("auth.noAccess");
  const [pending, startTransition] = useTransition();

  const signOut = () =>
    startTransition(async () => {
      // Ends the session on the backend (every app's) and clears its cookies,
      // then to the central sign-in (apps/auth/web), which comes back here.
      await authClient.signOut();
      window.location.assign(signInUrl);
    });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">{t("title")}</CardTitle>
        <CardDescription>
          {t.rich("description", {
            email: () => <span className="font-medium text-foreground">{email}</span>,
          })}
        </CardDescription>
      </CardHeader>
      <CardFooter>
        <Button className="w-full" disabled={pending} onClick={signOut}>
          {pending && <Spinner />}
          {t("signOut")}
        </Button>
      </CardFooter>
    </Card>
  );
}
