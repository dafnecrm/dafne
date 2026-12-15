import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthService as BetterAuthService } from '@thallesp/nestjs-better-auth';
import { isAPIError } from 'better-auth/api';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq, like } from 'drizzle-orm';
import { passkey, verification, type AuthDatabase } from '@dafne/backend-database-auth';
import {
  formatTwoFactorChannels,
  isSuperAdmin,
  SUPER_ADMIN_ROLE,
  type CreateUserBody,
  type SetUserTwoFactorBody,
  type UpdateUserBody,
} from '@dafne/contracts';
import { TRUST_DEVICE_IDENTIFIER_PREFIX } from './two-factor/context.js';
import type { Auth } from './auth.js';

/**
 * Frontend page that verification links send the user back to (the
 * frontend's app/(auth)/verify-email, also used by sign-up).
 */
export const VERIFY_EMAIL_CALLBACK_PATH = '/verify-email';

@Injectable()
export class AuthService implements OnModuleInit {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly betterAuth: BetterAuthService<Auth>,
    private readonly config: ConfigService,
    @InjectDrizzle() private readonly db: AuthDatabase,
  ) {}

  /** The migrator (@dafne/backend-migrator) has created the tables before the app starts. */
  async onModuleInit() {
    await this.createAdminUser();
    await this.promoteSuperAdmins();
  }

  /**
   * Gives the super-admin role to the users in SUPER_ADMIN_EMAILS
   * (comma-separated) who exist and don't have it yet: the first
   * super-admin can't be made from the UI, since only a super-admin grants
   * it. Missing users are skipped (they get it on a later start).
   */
  async promoteSuperAdmins() {
    const emails = (this.config.get<string>('SUPER_ADMIN_EMAILS') ?? '')
      .split(',')
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean);
    if (!emails.length) {
      return;
    }
    const { internalAdapter } = await this.betterAuth.instance.$context;
    for (const email of emails) {
      const found = await internalAdapter.findUserByEmail(email);
      if (!found) {
        this.logger.warn(`SUPER_ADMIN_EMAILS: no user ${email} yet`);
        continue;
      }
      if (isSuperAdmin((found.user as { role?: string | null }).role)) {
        continue;
      }
      await internalAdapter.updateUser(found.user.id, { role: SUPER_ADMIN_ROLE });
      this.logger.log(`User ${email} is now a super-admin`);
    }
  }

  /**
   * Creates a user and returns their ID. No email is sent: an unverified
   * user can't sign in until they get one (see sendVerificationEmail).
   * Throws Better Auth's APIError, e.g. code
   * USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL.
   *
   * Called without headers, so the admin plugin allows it without a
   * session: callers check permissions themselves.
   */
  async createUser(
    { firstname, lastname, email, password, role }: CreateUserBody,
    { emailVerified }: { emailVerified: boolean },
  ) {
    const { user } = await this.betterAuth.api.createUser({
      body: {
        email,
        password,
        name: `${firstname} ${lastname}`,
        role,
        data: { firstname, lastname, emailVerified },
      },
    });
    return user.id;
  }

  /**
   * Updates a user's names and role as the admin of `headers` (their
   * request's): Better Auth checks they may (and the auth options'
   * superAdminGuard that only a super-admin grants or changes super-admin),
   * and the change log records them. Throws Better Auth's APIError.
   */
  async updateUser(userId: string, { firstname, lastname, role }: UpdateUserBody, headers: Headers) {
    await this.betterAuth.api.adminUpdateUser({
      body: { userId, data: { firstname, lastname, name: `${firstname} ${lastname}`, role } },
      headers,
    });
  }

  /**
   * Deletes a user for good as the admin of `headers`, with their sessions,
   * accounts and what cascades from them (group memberships, app access,
   * AI conversations; the records they made keep no author). Better Auth
   * checks the admin may, and refuses to delete themselves; the change log
   * records it. Throws Better Auth's APIError.
   */
  async removeUser(userId: string, headers: Headers) {
    await this.betterAuth.api.removeUser({ body: { userId }, headers });
  }

  /**
   * Bans a user as the admin of `headers`: they can't sign in until
   * unbanned, and their sessions end. Better Auth checks the admin may,
   * and refuses to ban themselves; the change log records it.
   */
  async banUser(userId: string, reason: string | null, headers: Headers) {
    await this.betterAuth.api.banUser({
      body: { userId, ...(reason ? { banReason: reason } : {}) },
      headers,
    });
  }

  /**
   * Sets a user's two-factor authentication as the admin of `headers`:
   * whether sign-in asks for it, with which channels, and whether they may
   * trust a device. Better Auth checks the admin may (and superAdminGuard),
   * and the change log records it. Turning trust (or 2FA) off forgets the
   * devices trusted so far, so they ask again at the next sign-in.
   */
  async setTwoFactor(userId: string, { enabled, channels, trustDevice }: SetUserTwoFactorBody, headers: Headers) {
    await this.betterAuth.api.adminUpdateUser({
      body: {
        userId,
        data: {
          twoFactorEnabled: enabled,
          twoFactorChannels: formatTwoFactorChannels(channels),
          twoFactorTrustDevice: trustDevice,
        },
      },
      headers,
    });
    if (!enabled || !trustDevice) {
      await this.forgetTrustedDevices(userId);
    }
  }

  /** Drops the user's trusted devices (their trust cookies stop working). */
  async forgetTrustedDevices(userId: string) {
    await this.db
      .delete(verification)
      .where(and(eq(verification.value, userId), like(verification.identifier, `${TRUST_DEVICE_IDENTIFIER_PREFIX}%`)));
  }

  /**
   * Deletes one of a user's passkeys (a lost device). Returns false when
   * the user has no such passkey.
   */
  async removePasskey(userId: string, passkeyId: string): Promise<boolean> {
    const deleted = await this.db
      .delete(passkey)
      .where(and(eq(passkey.id, passkeyId), eq(passkey.userId, userId)))
      .returning({ id: passkey.id });
    return deleted.length > 0;
  }

  /** Lifts a user's ban as the admin of `headers`. */
  async unbanUser(userId: string, headers: Headers) {
    await this.betterAuth.api.unbanUser({ body: { userId }, headers });
  }

  /**
   * Sends the verification link, as sign-up does. Clicking it verifies the
   * email and signs the user in.
   */
  async sendVerificationEmail(email: string) {
    await this.betterAuth.api.sendVerificationEmail({
      body: { email, callbackURL: VERIFY_EMAIL_CALLBACK_PATH },
    });
  }

  /**
   * Creates the admin user from ADMIN_EMAIL / ADMIN_PASSWORD (and optional
   * ADMIN_FIRSTNAME / ADMIN_LASTNAME) if it doesn't exist yet.
   */
  async createAdminUser() {
    const email = this.config.get<string>('ADMIN_EMAIL');
    const password = this.config.get<string>('ADMIN_PASSWORD');
    if (!email || !password) {
      this.logger.warn(
        'ADMIN_EMAIL or ADMIN_PASSWORD not set: skipping admin user creation',
      );
      return;
    }
    const firstname = this.config.get<string>('ADMIN_FIRSTNAME') ?? 'Admin';
    const lastname = this.config.get<string>('ADMIN_LASTNAME') ?? 'User';

    try {
      // Verified: the admin has no link to click.
      await this.createUser(
        { firstname, lastname, email, password, role: 'admin' },
        { emailVerified: true },
      );
      this.logger.log(`Admin user ${email} created`);
    } catch (error) {
      if (
        isAPIError(error) &&
        error.body?.code === 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL'
      ) {
        // Admins created before verification was required are still unverified.
        const { internalAdapter } = await this.betterAuth.instance.$context;
        await internalAdapter.updateUserByEmail(email, { emailVerified: true });
        this.logger.log(`Admin user ${email} already exists`);
        return;
      }
      throw error;
    }
  }
}
