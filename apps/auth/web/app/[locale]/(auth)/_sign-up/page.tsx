import { getTranslations } from "next-intl/server";
import { useTranslations } from "next-intl";
import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@dafne/frontend-ui/components/skeleton";
import { ReturnToLink } from "@/components/return-to-link";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@dafne/frontend-ui/components/card";
import { SignUpForm } from "./sign-up-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth.signUp");
  return { title: t("meta") };
}

export default function SignUpPage() {
  const t = useTranslations("auth.signUp");
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">{t("title")}</CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent>
        <Suspense fallback={<Skeleton className="h-80 w-full" />}>
          <SignUpForm />
        </Suspense>
      </CardContent>
      <CardFooter className="justify-center text-muted-foreground">
        <span>
          {t("haveAccount")}{" "}
          <Suspense fallback={t("signIn")}>
            <ReturnToLink
              href="/sign-in"
              className="text-foreground underline underline-offset-4"
            >
              {t("signIn")}
            </ReturnToLink>
          </Suspense>
        </span>
      </CardFooter>
    </Card>
  );
}
