import { getTranslations } from "next-intl/server";
import type { Metadata } from "next";
import { TwoFactorForm } from "./two-factor-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth.twoFactor");
  return { title: t("meta") };
}

/** The second step of the sign-in (docs/auth-two-factor.md). */
export default function TwoFactorPage() {
  return <TwoFactorForm />;
}
