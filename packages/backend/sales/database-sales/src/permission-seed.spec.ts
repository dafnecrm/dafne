import { readdirSync, readFileSync } from 'node:fs';
import { PERMISSION_KEYS } from '@dafne/contracts';

// "Tutti gli utenti" has every permission: auth's init migration gives it
// the catalog of then, and each permission added since comes with a
// migration that gives it too:
// `INSERT INTO "auth"."user_group_permission" … SELECT "id", 'sales', p FROM "auth"."user_group" WHERE "all_users"`.
// Except the permissions meant for admins only, which no group gets by
// itself: the document and email templates (only admins set them, unless
// a group is given them on purpose).
const NOT_SEEDED = new Set([
  'DocumentTemplate.create',
  'DocumentTemplate.update',
  'DocumentTemplate.delete',
  'EmailTemplate.create',
  'EmailTemplate.update',
  'EmailTemplate.delete',
]);

describe('permission seeds', () => {
  it('seeds every permission of the catalog', () => {
    // In auth.user_group_permission, by app.
    const dirs = [new URL('../../../auth/database-auth/migrations/', import.meta.url)];
    const sql = dirs
      .flatMap((dir) =>
        readdirSync(dir)
          .filter((name) => /^\d{14}_/.test(name))
          .map((folder) => readFileSync(new URL(`${folder}/migration.sql`, dir), 'utf8')),
      )
      .join('\n');
    for (const key of PERMISSION_KEYS) {
      if (NOT_SEEDED.has(key)) {
        expect(sql).not.toContain(`'${key}'`);
      } else {
        expect(sql).toContain(`'${key}'`);
      }
    }
  });
});
