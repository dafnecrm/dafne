import { eq } from 'drizzle-orm';
import { setting, user, type AuthDatabase } from '@dafne/backend-database-auth';
import {
  DEFAULT_SECURITY_SETTINGS,
  securitySettingsSchema,
  type SecuritySettings,
  type SecuritySettingsBody,
} from '@dafne/contracts';

/** The `auth.setting` row of the sign-in's security settings. */
const SECURITY_KEY = 'security';

/**
 * The security settings now: the defaults, overridden by what admins
 * saved. Read on each use (no cache), so a change applies at once. A
 * stored value that no longer parses falls back to the defaults.
 */
export async function getSecuritySettings(db: AuthDatabase): Promise<SecuritySettings> {
  const [row] = await db
    .select({ value: setting.value, updatedAt: setting.updatedAt, updatedById: user.id, updatedByName: user.name })
    .from(setting)
    .leftJoin(user, eq(user.id, setting.updatedBy))
    .where(eq(setting.key, SECURITY_KEY));
  if (!row) {
    return { ...DEFAULT_SECURITY_SETTINGS, updatedAt: null, updatedBy: null };
  }
  const parsed = securitySettingsSchema.safeParse({ ...DEFAULT_SECURITY_SETTINGS, ...(row.value as object) });
  return {
    ...(parsed.success ? parsed.data : DEFAULT_SECURITY_SETTINGS),
    updatedAt: row.updatedAt,
    updatedBy: row.updatedById ? { id: row.updatedById, name: row.updatedByName ?? '' } : null,
  };
}

/** Saves the security settings as `actorId` (an admin; checked by the caller). */
export async function saveSecuritySettings(
  db: AuthDatabase,
  body: SecuritySettingsBody,
  actorId: string,
): Promise<SecuritySettings> {
  const now = new Date();
  await db
    .insert(setting)
    .values({ key: SECURITY_KEY, value: body, updatedAt: now, updatedBy: actorId })
    .onConflictDoUpdate({ target: setting.key, set: { value: body, updatedAt: now, updatedBy: actorId } });
  return getSecuritySettings(db);
}
