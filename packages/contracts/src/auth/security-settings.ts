import { z } from 'zod';
import { msg } from '../messages/index.ts';

/* ---------- Sign-in security settings (auth.setting, key "security") ---------- */

/** How long an emailed sign-in code is valid, in minutes: the bounds admins may pick. */
export const TWO_FACTOR_CODE_TTL_MIN = 1;
export const TWO_FACTOR_CODE_TTL_MAX = 30;

/**
 * Body of PUT /security-settings (global admins): the settings that apply
 * to every user's sign-in. A change applies to the next code sent.
 */
export const securitySettingsSchema = z.strictObject({
  /** Minutes an emailed sign-in code stays valid (default 10). */
  twoFactorCodeTtlMinutes: z
    .number({ error: msg('securitySettings.twoFactorCodeTtlMinutes.range') })
    .int({ error: msg('securitySettings.twoFactorCodeTtlMinutes.range') })
    .min(TWO_FACTOR_CODE_TTL_MIN, { error: msg('securitySettings.twoFactorCodeTtlMinutes.range') })
    .max(TWO_FACTOR_CODE_TTL_MAX, { error: msg('securitySettings.twoFactorCodeTtlMinutes.range') }),
});
export type SecuritySettingsBodyInput = z.input<typeof securitySettingsSchema>;
export type SecuritySettingsBody = z.output<typeof securitySettingsSchema>;

/** The settings when an admin hasn't changed them. */
export const DEFAULT_SECURITY_SETTINGS: SecuritySettingsBody = {
  twoFactorCodeTtlMinutes: 10,
};

/** Response of GET and PUT /security-settings. */
export interface SecuritySettings extends SecuritySettingsBody {
  /** Last change; null while the defaults apply. */
  updatedAt: Date | null;
  updatedBy: { id: string; name: string } | null;
}
