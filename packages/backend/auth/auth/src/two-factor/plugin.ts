import type { BetterAuthPlugin } from 'better-auth';
import { APIError, createAuthEndpoint, createAuthMiddleware, getSessionFromCtx } from 'better-auth/api';
import { generateAuthenticationOptions, verifyAuthenticationResponse } from '@simplewebauthn/server';
import { z } from 'zod';
import { parseTwoFactorChannels, type TwoFactorChallenge } from '@dafne/contracts';
import type { AuthEndpointContext, TwoFactorUser } from './context.js';
import { availableChannels, describeChannels } from './channels.js';
import { beginAttempt, completeSignIn } from './complete.js';
import { pendingSignIn, type PendingSignIn } from './pending.js';

export interface DafneTwoFactorOptions {
  /** The passkeys' relying party (a domain every app is under). */
  rpID: string;
  /** Minutes an emailed code stays valid now (the admins' setting). */
  codeTtlMinutes: () => Promise<number>;
}

/** How long the browser has to answer a passkey challenge. */
const PASSKEY_CHALLENGE_SECONDS = 300;

/** The passkey plugin's row. */
interface PasskeyRow {
  id: string;
  userId: string;
  credentialID: string;
  publicKey: string;
  counter: number;
  transports?: string | null;
}

const ADMIN_MANAGED = {
  code: 'TWO_FACTOR_ADMIN_MANAGED',
  message: 'Two-factor authentication is managed by the administrators.',
};
const CHANNEL_NOT_ALLOWED = {
  code: 'TWO_FACTOR_CHANNEL_NOT_ALLOWED',
  message: 'This sign-in method is not available for this user.',
};
const PASSKEY_FAILED = { code: 'PASSKEY_VERIFICATION_FAILED', message: 'The passkey could not be verified.' };
const NO_PENDING_SIGN_IN = { code: 'INVALID_TWO_FACTOR_COOKIE', message: 'Invalid two factor cookie' };

/**
 * Paths users may not call: admins turn 2FA on and off, TOTP apps and
 * backup codes are off, and a passkey is a second factor, never a sign-in
 * on its own.
 */
const BLOCKED_PATHS = new Set([
  '/two-factor/enable',
  '/two-factor/disable',
  '/two-factor/get-totp-uri',
  '/two-factor/verify-totp',
  '/two-factor/generate-backup-codes',
  '/two-factor/verify-backup-code',
  '/two-factor/view-backup-codes',
  '/sign-in/passkey',
  '/passkey/generate-authenticate-options',
  '/passkey/verify-authentication',
]);

/** Enrolling a passkey: only for users allowed to use one. */
const PASSKEY_REGISTRATION_PATHS = new Set(['/passkey/generate-register-options', '/passkey/verify-registration']);

/** The pending sign-in, or 401. */
async function requirePending(ctx: AuthEndpointContext): Promise<PendingSignIn> {
  const pending = await pendingSignIn(ctx);
  if (!pending) {
    throw APIError.from('UNAUTHORIZED', NO_PENDING_SIGN_IN);
  }
  return pending;
}

/** 403 unless `channel` is available to the pending user. */
async function requireChannel(ctx: AuthEndpointContext, user: TwoFactorUser, channel: 'email' | 'passkey') {
  if (!(await availableChannels(ctx, user)).includes(channel)) {
    throw APIError.from('FORBIDDEN', CHANNEL_NOT_ALLOWED);
  }
}

/**
 * The checks around Better Auth's own 2FA and passkey endpoints
 * (docs/auth-two-factor.md).
 */
export async function twoFactorGuard(ctx: AuthEndpointContext) {
  if (BLOCKED_PATHS.has(ctx.path)) {
    throw APIError.from('FORBIDDEN', ADMIN_MANAGED);
  }
  if (PASSKEY_REGISTRATION_PATHS.has(ctx.path)) {
    const session = await getSessionFromCtx(ctx);
    if (session && !parseTwoFactorChannels((session.user as TwoFactorUser).twoFactorChannels).includes('passkey')) {
      throw APIError.from('FORBIDDEN', CHANNEL_NOT_ALLOWED);
    }
    return;
  }
  if (ctx.path !== '/two-factor/send-otp' && ctx.path !== '/two-factor/verify-otp') {
    return;
  }
  // With a session, the plugin's OTP endpoints would turn 2FA on for the
  // user: only the pending sign-in may use them.
  if (await getSessionFromCtx(ctx)) {
    throw APIError.from('FORBIDDEN', ADMIN_MANAGED);
  }
  const pending = await requirePending(ctx);
  await requireChannel(ctx, pending.user, 'email');
  const body = (ctx.body ?? {}) as { trustDevice?: boolean };
  if (body.trustDevice && !pending.user.twoFactorTrustDevice) {
    return { context: { body: { ...body, trustDevice: false } } };
  }
  return;
}

/** The origin the browser signed the passkey answer for: a trusted one. */
function requestOrigin(ctx: AuthEndpointContext): string {
  const origin = ctx.headers?.get('origin') ?? '';
  if (!origin || !ctx.context.isTrustedOrigin(origin)) {
    throw APIError.from('FORBIDDEN', { code: 'INVALID_ORIGIN', message: 'Invalid origin' });
  }
  return origin;
}

async function userPasskeys(ctx: AuthEndpointContext, userId: string): Promise<PasskeyRow[]> {
  return ctx.context.adapter.findMany<PasskeyRow>({ model: 'passkey', where: [{ field: 'userId', value: userId }] });
}

/**
 * Dafne's side of 2FA: what the sign-in page asks of the pending sign-in,
 * and the passkey channel (the twoFactor plugin has only codes).
 */
export const dafneTwoFactor = (options: DafneTwoFactorOptions) =>
  ({
    id: 'dafne-two-factor',
    hooks: {
      before: [
        {
          matcher: (context) =>
            BLOCKED_PATHS.has(context.path ?? '') ||
            PASSKEY_REGISTRATION_PATHS.has(context.path ?? '') ||
            context.path === '/two-factor/send-otp' ||
            context.path === '/two-factor/verify-otp',
          handler: createAuthMiddleware(twoFactorGuard),
        },
      ],
    },
    endpoints: {
      /** GET /two-factor/challenge: the channels the pending sign-in may use. */
      twoFactorChallenge: createAuthEndpoint('/two-factor/challenge', { method: 'GET' }, async (ctx) => {
        const { user } = await requirePending(ctx);
        const channels = await availableChannels(ctx, user);
        return ctx.json({
          channels: describeChannels(user, channels),
          trustDeviceAllowed: !!user.twoFactorTrustDevice,
          codeTtlMinutes: await options.codeTtlMinutes(),
        } satisfies TwoFactorChallenge);
      }),

      /** POST /two-factor/passkey/options: a WebAuthn challenge over the user's passkeys. */
      twoFactorPasskeyOptions: createAuthEndpoint('/two-factor/passkey/options', { method: 'POST' }, async (ctx) => {
        const pending = await requirePending(ctx);
        await requireChannel(ctx, pending.user, 'passkey');
        const passkeys = await userPasskeys(ctx, pending.user.id);
        const authOptions = await generateAuthenticationOptions({
          rpID: options.rpID,
          userVerification: 'preferred',
          allowCredentials: passkeys.map((passkey) => ({
            id: passkey.credentialID,
            transports: passkey.transports?.split(',') as never,
          })),
        });
        const identifier = `2fa-passkey-${pending.key}`;
        await ctx.context.internalAdapter.deleteVerificationByIdentifier(identifier).catch(() => undefined);
        await ctx.context.internalAdapter.createVerificationValue({
          identifier,
          value: authOptions.challenge,
          expiresAt: new Date(Date.now() + PASSKEY_CHALLENGE_SECONDS * 1000),
        });
        return ctx.json(authOptions);
      }),

      /** POST /two-factor/passkey/verify: the browser's answer; signs the user in. */
      twoFactorPasskeyVerify: createAuthEndpoint(
        '/two-factor/passkey/verify',
        {
          method: 'POST',
          body: z.object({
            response: z.object({ id: z.string() }).passthrough(),
            trustDevice: z.boolean().optional(),
          }),
        },
        async (ctx) => {
          const pending = await requirePending(ctx);
          await requireChannel(ctx, pending.user, 'passkey');
          const origin = requestOrigin(ctx);
          const attempt = await beginAttempt(ctx, pending);
          const challenge = await ctx.context.internalAdapter.consumeVerificationValue(`2fa-passkey-${pending.key}`);
          if (!challenge) {
            await attempt.restore();
            throw APIError.from('BAD_REQUEST', { code: 'CHALLENGE_NOT_FOUND', message: 'Challenge not found' });
          }
          const [passkey] = await ctx.context.adapter.findMany<PasskeyRow>({
            model: 'passkey',
            where: [
              { field: 'credentialID', value: ctx.body.response.id },
              { field: 'userId', value: pending.user.id },
            ],
          });
          let verified = false;
          let newCounter = 0;
          if (passkey) {
            try {
              const result = await verifyAuthenticationResponse({
                response: ctx.body.response as never,
                expectedChallenge: challenge.value,
                expectedOrigin: origin,
                expectedRPID: options.rpID,
                credential: {
                  id: passkey.credentialID,
                  // Stored base64 by the passkey plugin.
                  publicKey: new Uint8Array(Buffer.from(passkey.publicKey, 'base64')),
                  counter: passkey.counter,
                  transports: passkey.transports?.split(',') as never,
                },
                requireUserVerification: false,
              });
              verified = result.verified;
              newCounter = result.authenticationInfo.newCounter;
            } catch (error) {
              ctx.context.logger.warn(`Passkey verification failed for user ${pending.user.id}`, error);
            }
          }
          if (!passkey || !verified) {
            await attempt.recordFailure();
            throw APIError.from('UNAUTHORIZED', PASSKEY_FAILED);
          }
          await ctx.context.adapter.update({
            model: 'passkey',
            where: [{ field: 'id', value: passkey.id }],
            update: { counter: newCounter },
          });
          return completeSignIn(ctx, pending, {
            trustDevice: !!ctx.body.trustDevice && !!pending.user.twoFactorTrustDevice,
          });
        },
      ),
    },
    rateLimit: [
      {
        pathMatcher: (path: string) => path.startsWith('/two-factor/passkey/'),
        window: 10,
        max: 5,
      },
    ],
  }) satisfies BetterAuthPlugin;
