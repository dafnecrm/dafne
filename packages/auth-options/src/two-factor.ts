import { twoFactor } from 'better-auth/plugins';
import { TWO_FACTOR_CODE_TTL_MAX } from '@dafne/contracts';

/*
 * Two-factor authentication at sign-in (docs/auth-two-factor.md). Better
 * Auth's twoFactor plugin holds the pending sign-in: when the user has
 * `twoFactorEnabled`, sign-in drops the session it made, sets the signed
 * `two_factor` cookie and answers `twoFactorRedirect: true`. Its OTP
 * endpoints are the email channel; the passkey channel is Dafne's
 * (`dafneTwoFactor`, @dafne/backend-auth). TOTP apps and backup codes are
 * off. Admins turn it on per user (`PUT /users/:id/two-factor`).
 */

/** How long a trusted device skips the second factor: 30 days. */
export const TRUST_DEVICE_MAX_AGE = 30 * 24 * 60 * 60;

/**
 * The plugin's options without the sender (added by createAuth, which has
 * Resend and the database). Codes are stored for the longest validity
 * admins may pick; the sender narrows each one to the current setting.
 * The pending sign-in outlives any code, so a resent code still has one.
 */
export const twoFactorPluginOptions = {
  totpOptions: { disable: true },
  otpOptions: {
    storeOTP: 'hashed' as const,
    // Minutes.
    period: TWO_FACTOR_CODE_TTL_MAX,
    allowedAttempts: 5,
  },
  // Seconds.
  twoFactorCookieMaxAge: (TWO_FACTOR_CODE_TTL_MAX + 5) * 60,
  trustDeviceMaxAge: TRUST_DEVICE_MAX_AGE,
} satisfies Parameters<typeof twoFactor>[0];

/**
 * The user fields admins set besides the plugin's `twoFactorEnabled`. Not
 * writable by the user (`input: false`): only admins change them, through
 * the users API.
 */
export const twoFactorUserFields = {
  /** The allowed channels, comma-separated (`email,passkey`). */
  twoFactorChannels: {
    type: 'string' as const,
    required: false,
    defaultValue: 'email',
    input: false,
  },
  /** Whether the user may trust a device for TRUST_DEVICE_MAX_AGE. */
  twoFactorTrustDevice: {
    type: 'boolean' as const,
    required: false,
    defaultValue: false,
    input: false,
  },
};
