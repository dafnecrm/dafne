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
  CardHeader,
  CardTitle,
} from "@dafne/frontend-ui/components/card";
import { SignInForm } from "./sign-in-form";
import { PawPrint } from "lucide-react";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth.signIn");
  return { title: t("meta") };
}

export default function SignInPage() {
  const t = useTranslations("auth.signIn");
  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-4 items-center justify-center">
          <PawPrint />
          <span className="font-medium text-2xl bg-linear-to-r from-primary to-[dimgrey] bg-clip-text text-transparent">
            Dafne
          </span>
        </div>
        <CardTitle className="text-xl text-center">{t("title")}</CardTitle>
        <CardDescription className="text-center">
          {t("description")}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {/* The form and its links keep the return URL (?redirect=). */}
        <Suspense fallback={<Skeleton className="h-64 w-full" />}>
          <SignInForm />
          {/* <SignUpLink /> */}
        </Suspense>
      </CardContent>
    </Card>
  );
}

function SignUpLink() {
  const t = useTranslations("auth.signIn");
  return (
    <div className="flex justify-center text-muted-foreground mt-4">
      <span>
        {t("noAccount")}{" "}
        <ReturnToLink
          href="/sign-up"
          className="text-foreground underline underline-offset-4"
        >
          {t("signUp")}
        </ReturnToLink>
      </span>
    </div>
  );
}
