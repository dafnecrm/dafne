import type { createAuthMiddleware } from 'better-auth/api';

/**
 * What a Better Auth hook or endpoint gets: the request (headers, body,
 * signed cookies) and the auth context (adapters, secret, cookies).
 */
export type AuthEndpointContext = Parameters<Parameters<typeof createAuthMiddleware>[0]>[0];

/** A Better Auth user with the fields 2FA reads. */
export interface TwoFactorUser {
  id: string;
  email: string;
  name: string;
  twoFactorEnabled?: boolean | null;
  twoFactorChannels?: string | null;
  twoFactorTrustDevice?: boolean | null;
}

/** The twoFactor plugin's cookies (better-auth/plugins/two-factor constant.ts, 1.7.12). */
export const TWO_FACTOR_COOKIE_NAME = 'two_factor';
export const TRUST_DEVICE_COOKIE_NAME = 'trust_device';

/** The prefix of the trusted devices' rows in `auth.verification` (value: the user id). */
export const TRUST_DEVICE_IDENTIFIER_PREFIX = 'trust-device-';
