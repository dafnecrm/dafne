import { startAuthentication } from "@simplewebauthn/browser";
import type { Json, TwoFactorChallenge } from "@dafne/contracts";
import type { AuthError } from "./errors.ts";
import { authClient } from "./client.ts";

/*
 * Dafne's endpoints of the second factor (apps/auth/api, `dafneTwoFactor`):
 * what the pending sign-in may use, and the passkey channel. The email
 * channel is Better Auth's own (`authClient.twoFactor.sendOtp`,
 * `verifyOtp`). See docs/auth-two-factor.md.
 */

type Result<T> = { data: T; error: null } | { data: null; error: AuthError };

/**
 * The channels the pending sign-in may use; an error (401) when there's no
 * pending sign-in (it expired: sign in again).
 */
export async function getTwoFactorChallenge(): Promise<Result<Json<TwoFactorChallenge>>> {
  const { data, error } = await authClient.$fetch<Json<TwoFactorChallenge>>("/two-factor/challenge", {
    method: "GET",
  });
  return error ? { data: null, error } : { data: data as Json<TwoFactorChallenge>, error: null };
}

/**
 * Proves the second factor with a passkey: asks apps/auth/api for a challenge,
 * lets the browser sign it (the user picks the passkey), sends the answer.
 * On success the session cookie is set.
 */
export async function verifyTwoFactorPasskey({ trustDevice }: { trustDevice: boolean }): Promise<Result<true>> {
  const options = await authClient.$fetch<Parameters<typeof startAuthentication>[0]["optionsJSON"]>(
    "/two-factor/passkey/options",
    { method: "POST", body: {} },
  );
  if (options.error) {
    return { data: null, error: options.error };
  }
  let response;
  try {
    response = await startAuthentication({ optionsJSON: options.data! });
  } catch {
    // Cancelled, timed out or no passkey on this device.
    return { data: null, error: { status: 400, code: "PASSKEY_CANCELLED" } };
  }
  const { error } = await authClient.$fetch("/two-factor/passkey/verify", {
    method: "POST",
    body: { response, trustDevice },
  });
  return error ? { data: null, error } : { data: true, error: null };
}
