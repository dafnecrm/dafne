import { Logger } from '@nestjs/common';
import type { Resend } from 'resend';
import { parseTwoFactorChannels, type ContractLocale, type TwoFactorChallengeChannel, type TwoFactorChannelId } from '@dafne/contracts';
import type { AuthEndpointContext, TwoFactorUser } from './context.js';

/*
 * The second factors (channels) a user can prove at sign-in. Admins allow
 * some per user (`twoFactorChannels`); a channel is *available* when it is
 * allowed and the user can use it. A future step-up flow (completing an
 * order) reuses this registry (docs/auth-two-factor.md).
 */

const logger = new Logger('TwoFactor');

/** What a channel needs to know about the user's setup. */
export interface ChannelFacts {
  /** How many passkeys the user enrolled. */
  passkeys: number;
}

export interface TwoFactorChannel {
  id: TwoFactorChannelId;
  /** Whether `user` can use this channel now. */
  isAvailable(user: TwoFactorUser, facts: ChannelFacts): boolean;
}

/**
 * Email: when allowed, or as the fallback while passkey is the only
 * allowed channel and the user has none yet (they sign in with a code
 * once, then enroll one).
 */
export const emailChannel: TwoFactorChannel = {
  id: 'email',
  isAvailable(user, facts) {
    const allowed = parseTwoFactorChannels(user.twoFactorChannels);
    return allowed.includes('email') || (allowed.includes('passkey') && facts.passkeys === 0);
  },
};

/** Passkey: when allowed and the user enrolled at least one. */
export const passkeyChannel: TwoFactorChannel = {
  id: 'passkey',
  isAvailable(user, facts) {
    return parseTwoFactorChannels(user.twoFactorChannels).includes('passkey') && facts.passkeys > 0;
  },
};

/** Every channel, in the order the sign-in page offers them. */
export const TWO_FACTOR_CHANNEL_REGISTRY: TwoFactorChannel[] = [passkeyChannel, emailChannel];

/** How many passkeys `userId` enrolled (the passkey plugin's table). */
export async function countPasskeys(ctx: AuthEndpointContext, userId: string): Promise<number> {
  return ctx.context.adapter.count({ model: 'passkey', where: [{ field: 'userId', value: userId }] });
}

/** The ids of the channels `user` can use now. */
export async function availableChannels(ctx: AuthEndpointContext, user: TwoFactorUser): Promise<TwoFactorChannelId[]> {
  const facts: ChannelFacts = { passkeys: await countPasskeys(ctx, user.id) };
  return TWO_FACTOR_CHANNEL_REGISTRY.filter((channel) => channel.isAvailable(user, facts)).map((channel) => channel.id);
}

/** "l***@example.com": enough to recognize the address, not to learn it. */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf('@');
  if (at <= 0) {
    return '***';
  }
  return `${email[0]}***${email.slice(at)}`;
}

/** The channels as the sign-in page gets them. */
export function describeChannels(user: TwoFactorUser, ids: TwoFactorChannelId[]): TwoFactorChallengeChannel[] {
  return ids.map((id) => (id === 'email' ? { id, destination: maskEmail(user.email) } : { id }));
}

/** The sign-in code email, by language. */
const CODE_EMAIL = {
  en: {
    subject: 'Dafne - Your sign-in code',
    html: (code: string, minutes: number) =>
      `<p>Your Dafne sign-in code is:</p><p style="font-size:24px;font-weight:bold;letter-spacing:4px">${code}</p>` +
      `<p>It is valid for ${minutes} minutes. If you didn't try to sign in, change your password.</p>`,
  },
  it: {
    subject: 'Dafne - Il tuo codice di accesso',
    html: (code: string, minutes: number) =>
      `<p>Il tuo codice di accesso a Dafne è:</p><p style="font-size:24px;font-weight:bold;letter-spacing:4px">${code}</p>` +
      `<p>È valido per ${minutes} minuti. Se non hai provato ad accedere, cambia la password.</p>`,
  },
};

/** Who Dafne's own emails (verification, sign-in codes) come from. */
export const AUTH_EMAIL_FROM = 'Dafne <noreply@dafne.redpike.eu>';

/**
 * Sends the sign-in code by email, in `locale`. Not awaited by the caller's
 * response: it logs failures, with ids, never addresses nor codes.
 */
export async function sendCodeEmail(
  resend: Resend | undefined,
  { user, code, minutes, locale }: { user: TwoFactorUser; code: string; minutes: number; locale: ContractLocale },
) {
  if (!resend) {
    throw new Error('RESEND_API_KEY is not set');
  }
  const email = CODE_EMAIL[locale];
  const { error } = await resend.emails.send({
    from: AUTH_EMAIL_FROM,
    to: user.email,
    subject: email.subject,
    html: email.html(code, minutes),
  });
  if (error) {
    logger.error(`Sign-in code email to user ${user.id} failed: ${error.message}`);
  }
}
