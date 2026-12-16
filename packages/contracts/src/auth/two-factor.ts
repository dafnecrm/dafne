import { z } from 'zod';
import { msg } from '../messages/index.ts';

/* ---------- Two-factor authentication (docs/auth-two-factor.md) ---------- */

/**
 * How a user proves the second factor at sign-in: a code sent by email,
 * or a passkey they enrolled. Admins pick which ones each user may use.
 */
export const TWO_FACTOR_CHANNELS = ['email', 'passkey'] as const;
export type TwoFactorChannelId = (typeof TWO_FACTOR_CHANNELS)[number];

/**
 * A user's allowed channels as stored (`user.two_factor_channels`,
 * comma-separated): the known ones, in TWO_FACTOR_CHANNELS order, without
 * duplicates. Email when none is stored.
 */
export function parseTwoFactorChannels(value: string | null | undefined): TwoFactorChannelId[] {
  const items = (value ?? '').split(',').map((item) => item.trim());
  const channels = TWO_FACTOR_CHANNELS.filter((channel) => items.includes(channel));
  return channels.length ? channels : ['email'];
}

/** The channels as stored: comma-separated, in TWO_FACTOR_CHANNELS order. */
export function formatTwoFactorChannels(channels: readonly TwoFactorChannelId[]): string {
  return TWO_FACTOR_CHANNELS.filter((channel) => channels.includes(channel)).join(',');
}

/**
 * Body of PUT /users/:id/two-factor (admins only): whether the user must
 * pass a second factor at sign-in, with which channels, and whether they
 * may trust a device for 30 days (no second factor there).
 */
export const setUserTwoFactorBodySchema = z.strictObject({
  enabled: z.boolean(),
  channels: z
    .array(z.enum(TWO_FACTOR_CHANNELS))
    .min(1, { error: msg('users.twoFactor.channels.required') })
    .transform((channels) => [...new Set(channels)]),
  trustDevice: z.boolean(),
});
export type SetUserTwoFactorBodyInput = z.input<typeof setUserTwoFactorBodySchema>;
export type SetUserTwoFactorBody = z.output<typeof setUserTwoFactorBodySchema>;

/** A channel the pending sign-in can use (GET /api/auth/two-factor/challenge). */
export type TwoFactorChallengeChannel =
  /** `destination`: the masked address the code goes to, e.g. "l***@example.com". */
  | { id: 'email'; destination: string }
  | { id: 'passkey' };

/**
 * Response of GET /api/auth/two-factor/challenge: what the pending sign-in
 * (after the password, before the second factor) may use.
 */
export interface TwoFactorChallenge {
  /** Passkey first when available. */
  channels: TwoFactorChallengeChannel[];
  /** Whether "trust this device" may be offered. */
  trustDeviceAllowed: boolean;
  /** Minutes an emailed code stays valid. */
  codeTtlMinutes: number;
}

/** A passkey as admins see it (GET /users/:id): never its key. */
export interface UserPasskey {
  id: string;
  name: string | null;
  deviceType: string;
  createdAt: Date | null;
}
