import { TWO_FACTOR_COOKIE_NAME, type AuthEndpointContext, type TwoFactorUser } from './context.js';

/** A sign-in that passed the password and waits for the second factor. */
export interface PendingSignIn {
  /** The signed `two_factor` cookie's value: the challenge's id. */
  key: string;
  user: TwoFactorUser;
}

/**
 * The pending sign-in of this request, from its `two_factor` cookie, as
 * the twoFactor plugin reads it (verifyTwoFactor, 1.7.12): the cookie names
 * a verification row whose value is the user's id. Null without one, or
 * when it has expired.
 */
export async function pendingSignIn(ctx: AuthEndpointContext): Promise<PendingSignIn | null> {
  const cookie = ctx.context.createAuthCookie(TWO_FACTOR_COOKIE_NAME);
  const key = await ctx.getSignedCookie(cookie.name, ctx.context.secret);
  if (!key) {
    return null;
  }
  const verification = await ctx.context.internalAdapter.findVerificationValue(key);
  if (!verification || new Date(verification.expiresAt) <= new Date()) {
    return null;
  }
  const user = await ctx.context.internalAdapter.findUserById(verification.value);
  if (!user) {
    return null;
  }
  return { key, user: user as TwoFactorUser };
}
