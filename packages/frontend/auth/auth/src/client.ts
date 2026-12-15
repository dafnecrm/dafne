import { createAuthClient } from "better-auth/react";
import { useTranslations } from "next-intl";
import { authErrorField, authErrorKey, type AuthError } from "./errors.ts";
import { authPlugins } from "./plugins.ts";

/**
 * Better Auth client for the browser. With no baseURL it calls
 * `<this origin>/api/auth`, which the app proxies to the backend.
 */
export const authClient = createAuthClient({ plugins: authPlugins() });

export type Session = typeof authClient.$Infer.Session;
export type User = Session["user"];

/**
 * A user-facing message for a Better Auth error, in the user's language.
 * The keys (`auth.errors.*`, `common.errors.generic`) are the app's
 * messages; anything unmapped falls back to the error's own text.
 */
export function useAuthErrorMessage() {
  const t = useTranslations();
  return (error: AuthError) => {
    const key = authErrorKey(error);
    if (key) {
      return t(key);
    }
    return error.message || t("common.errors.generic");
  };
}

/**
 * A Better Auth error as a form shows it (`setServerError` of
 * `@dafne/frontend-forms`): the message, the status (4xx titles the alert
 * as a rejection) and the field it's about, when known.
 */
export function useAuthServerError() {
  const message = useAuthErrorMessage();
  return (error: AuthError) => ({
    error: message(error),
    status: error.status,
    field: authErrorField(error),
  });
}

export { getTwoFactorChallenge, verifyTwoFactorPasskey } from "./two-factor.ts";
