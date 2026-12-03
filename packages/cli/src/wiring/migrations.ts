import { randomUUID } from 'node:crypto';
import type { Changes } from '../core/changes.ts';

/* Hand-written migrations, as `db generate --custom` makes them. */

/** yyyyMMddHHmmss (UTC), as drizzle-kit names its migration folders. */
export function timestamp(date = new Date()) {
  return date.toISOString().replace(/\D/g, '').slice(0, 14);
}

/** The migration folders of a schema package's `migrations/`, oldest first. */
export const migrationFolders = (changes: Changes, dir: string) =>
  changes
    .list(dir)
    .filter((m) => /^\d{14}_/.test(m))
    .sort();

/**
 * A hand-written migration in `dir` (a schema package's `migrations/`):
 * `<stamp>_<name>/migration.sql` and a snapshot chained to the last one:
 * a `diff` with no deltas (drizzle-kit allows one `base`, the first), so
 * the next `db generate` sees the schema unchanged. The stamp is never
 * before (or on) the last one's: the migrator orders by it. Returns the
 * folder.
 */
export function addCustomMigration(
  changes: Changes,
  dir: string,
  name: string,
  sql: string,
): string {
  const folders = migrationFolders(changes, dir);
  const last = folders[folders.length - 1];
  const lastSnapshot = last ? changes.read(`${dir}/${last}/snapshot.json`) : undefined;
  const previous = lastSnapshot ? (JSON.parse(lastSnapshot) as { id: string }) : undefined;

  let stamp = timestamp();
  if (last && stamp <= last.slice(0, 14)) {
    stamp = String(Number(last.slice(0, 14)) + 1);
  }
  const folder = `${dir}/${stamp}_${name}`;
  changes.create(`${folder}/migration.sql`, sql);
  changes.create(
    `${folder}/snapshot.json`,
    `${JSON.stringify(
      previous
        ? { type: 'diff', version: '9', dialect: 'postgres', id: randomUUID(), prevIds: [previous.id], footprints: [], deltas: [] }
        : {
            type: 'base',
            version: '9',
            dialect: 'postgres',
            id: randomUUID(),
            prevIds: ['00000000-0000-0000-0000-000000000000'],
            footprints: [],
            ddl: [],
          },
      null,
      2,
    )}\n`,
  );
  return folder;
}
