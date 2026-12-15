import { createHmac } from 'node:crypto';
import { APIError } from 'better-auth/api';
import { expireCookie, setSessionCookie } from 'better-auth/cookies';
import { generateRandomString } from 'better-auth/crypto';
import { TWO_FACTOR_ERROR_CODES } from 'better-auth/plugins';
import { TRUST_DEVICE_MAX_AGE } from '@dafne/auth-options';
import {
  TRUST_DEVICE_COOKIE_NAME,
  TRUST_DEVICE_IDENTIFIER_PREFIX,
  TWO_FACTOR_COOKIE_NAME,
  type AuthEndpointContext,
} from './context.js';
import type { PendingSignIn } from './pending.js';

/*
 * What the twoFactor plugin does once a second factor is proven
 * (verifyTwoFactor's `valid` and `beginAttempt`, better-auth 1.7.12, not
 * exported), for the channels it doesn't know (passkey). Check these
 * against the plugin when upgrading Better Auth.
 */

/** Wrong answers allowed per pending sign-in, as the OTP's. */
export const ALLOWED_ATTEMPTS = 5;

/**
 * Counts one attempt at the pending sign-in (its `2fa-attempts-<key>` row,
 * shared with the email code): past ALLOWED_ATTEMPTS the sign-in is
 * dropped and the user must enter the password again.
 */
export async function beginAttempt(ctx: AuthEndpointContext, pending: PendingSignIn) {
  const identifier = `2fa-attempts-${pending.key}`;
  const cookie = ctx.context.createAuthCookie(TWO_FACTOR_COOKIE_NAME);
  const consumed = await ctx.context.internalAdapter.consumeVerificationValue(identifier).catch(() => null);
  if (!consumed) {
    throw APIError.from('UNAUTHORIZED', TWO_FACTOR_ERROR_CODES.INVALID_TWO_FACTOR_COOKIE);
  }
  const parsed = Number(consumed.value);
  const attempts = Number.isInteger(parsed) && parsed >= 0 ? parsed : ALLOWED_ATTEMPTS;
  if (attempts >= ALLOWED_ATTEMPTS) {
    await ctx.context.internalAdapter.consumeVerificationValue(pending.key).catch(() => null);
    expireCookie(ctx, cookie);
    throw APIError.from('BAD_REQUEST', TWO_FACTOR_ERROR_CODES.TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE);
  }
  const rearm = (count: number) =>
    ctx.context.internalAdapter
      .createVerificationValue({ value: `${count}`, identifier, expiresAt: consumed.expiresAt })
      .catch(() => undefined);
  return {
    recordFailure: () => rearm(attempts + 1),
    restore: () => rearm(attempts),
  };
}

/** The trust-device cookie's signature, as the plugin checks it at sign-in. */
export function trustDeviceToken(secret: string, userId: string, identifier: string): string {
  return createHmac('sha256', secret).update(`${userId}!${identifier}`).digest('base64url');
}

/**
 * Ends the pending sign-in with a session: consumes the challenge, signs
 * the user in (as "remember me" was asked), and, when `trustDevice`, makes
 * this browser trusted for TRUST_DEVICE_MAX_AGE.
 */
export async function completeSignIn(ctx: AuthEndpointContext, pending: PendingSignIn, { trustDevice }: { trustDevice: boolean }) {
  const twoFactorCookie = ctx.context.createAuthCookie(TWO_FACTOR_COOKIE_NAME);
  const consumed = await ctx.context.internalAdapter.consumeVerificationValue(pending.key);
  if (!consumed || consumed.value !== pending.user.id) {
    expireCookie(ctx, twoFactorCookie);
    throw APIError.from('UNAUTHORIZED', TWO_FACTOR_ERROR_CODES.INVALID_TWO_FACTOR_COOKIE);
  }
  const dontRememberMe = await ctx.getSignedCookie(ctx.context.authCookies.dontRememberToken.name, ctx.context.secret);
  const session = await ctx.context.internalAdapter.createSession(pending.user.id, !!dontRememberMe);
  if (!session) {
    throw APIError.from('INTERNAL_SERVER_ERROR', { message: 'failed to create session', code: 'FAILED_TO_CREATE_SESSION' });
  }
  await setSessionCookie(ctx, { session, user: pending.user as never });
  expireCookie(ctx, twoFactorCookie);
  if (trustDevice) {
    const trustCookie = ctx.context.createAuthCookie(TRUST_DEVICE_COOKIE_NAME, { maxAge: TRUST_DEVICE_MAX_AGE });
    const identifier = `${TRUST_DEVICE_IDENTIFIER_PREFIX}${generateRandomString(32)}`;
    await ctx.context.internalAdapter.createVerificationValue({
      value: pending.user.id,
      identifier,
      expiresAt: new Date(Date.now() + TRUST_DEVICE_MAX_AGE * 1000),
    });
    const token = trustDeviceToken(ctx.context.secret, pending.user.id, identifier);
    await ctx.setSignedCookie(trustCookie.name, `${token}!${identifier}`, ctx.context.secret, trustCookie.attributes);
    expireCookie(ctx, ctx.context.authCookies.dontRememberToken);
  }
  return ctx.json({ status: true });
}
