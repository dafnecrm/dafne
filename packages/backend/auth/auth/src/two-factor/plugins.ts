import { passkey } from '@better-auth/passkey';
import { twoFactor } from 'better-auth/plugins';
import { twoFactorPluginOptions } from '@dafne/auth-options';
import { TWO_FACTOR_COOKIE_NAME, type AuthEndpointContext, type TwoFactorUser } from './context.js';
import { dafneTwoFactor } from './plugin.js';

export interface TwoFactorPluginsOptions {
  /** The passkeys' relying party (see CreateAuthOptions.passkeyRpID). */
  rpID: string;
  /** Minutes an emailed code stays valid now (the admins' setting). */
  codeTtlMinutes: () => Promise<number>;
  /** Sends the code (the email channel); not awaited by the response. */
  sendCode: (data: { user: TwoFactorUser; code: string; minutes: number; acceptLanguage?: string }) => Promise<void>;
}

/**
 * The twoFactor plugin stores each code for the longest validity admins
 * may pick (twoFactorPluginOptions): narrows the one just stored, for the
 * pending sign-in of `ctx`, to `minutes`.
 */
export async function narrowCodeExpiry(ctx: AuthEndpointContext, minutes: number) {
  const key = await ctx.getSignedCookie(ctx.context.createAuthCookie(TWO_FACTOR_COOKIE_NAME).name, ctx.context.secret);
  if (!key) {
    return;
  }
  await ctx.context.internalAdapter.updateVerificationByIdentifier(`2fa-otp-${key}`, {
    expiresAt: new Date(Date.now() + minutes * 60_000),
  });
}

/**
 * The plugins of 2FA at sign-in (docs/auth-two-factor.md): Better Auth's
 * twoFactor (the pending sign-in and the email channel's codes), its
 * passkeys (enrolled by the users, never a sign-in on their own) and
 * Dafne's (the passkey channel, the challenge and the checks).
 */
export function twoFactorPlugins({ rpID, codeTtlMinutes, sendCode }: TwoFactorPluginsOptions) {
  return [
    twoFactor({
      ...twoFactorPluginOptions,
      otpOptions: {
        ...twoFactorPluginOptions.otpOptions,
        sendOTP: async ({ user, otp }, ctx) => {
          const minutes = await codeTtlMinutes();
          if (ctx) {
            await narrowCodeExpiry(ctx as unknown as AuthEndpointContext, minutes);
          }
          const acceptLanguage = ctx?.headers?.get('accept-language') ?? undefined;
          // Not awaited, as the verification email: the response time
          // tells nothing, and a slow provider doesn't hold the page.
          void sendCode({ user: user as TwoFactorUser, code: otp, minutes, acceptLanguage }).catch((error: unknown) =>
            console.error(`Sign-in code email to user ${user.id} failed:`, error),
          );
        },
      },
    }),
    passkey({ rpID, rpName: 'Dafne' }),
    dafneTwoFactor({ rpID, codeTtlMinutes }),
  ] as const;
}
