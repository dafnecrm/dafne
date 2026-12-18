import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { readEnv } from '../src/core/env-file.ts';
import {
  applyEnvChanges,
  currentAnswers,
  DEFAULT_ANSWERS,
  ENV_FILES,
  ownerUrl,
  planEnvChanges,
} from '../src/core/setup.ts';

const ROOT = join(import.meta.dirname, '..', '..', '..');

/** A temp root with the 5 .env.example files of the repo, and no .env. */
function exampleRoot(): string {
  const root = mkdtempSync(join(tmpdir(), 'dafne-setup-'));
  for (const file of ENV_FILES) {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    copyFileSync(join(ROOT, `${file}.example`), join(root, `${file}.example`));
  }
  return root;
}

const env = (root: string, file: string) => readEnv(readFileSync(join(root, file), 'utf8'));

describe('ownerUrl', () => {
  it('keeps host, port and query, and encodes the password', () => {
    expect(ownerUrl('postgres://postgres:secret@db.x:5433/postgres?sslmode=require', 'crm', 'crm', 'p@ss word')).toBe(
      'postgres://crm:p%40ss%20word@db.x:5433/crm?sslmode=require',
    );
  });
});

describe('planEnvChanges and applyEnvChanges', () => {
  it('creates the 5 files with a generated secret, and a re-run changes nothing', () => {
    const root = exampleRoot();
    const changes = planEnvChanges(root, DEFAULT_ANSWERS, () => 'S');
    expect(changes.map((change) => [change.file, change.action])).toEqual(ENV_FILES.map((file) => [file, 'create']));
    expect(changes[0].values.BETTER_AUTH_SECRET).toBe('S');
    applyEnvChanges(root, changes);
    expect(ENV_FILES.every((file) => existsSync(join(root, file)))).toBe(true);
    expect(planEnvChanges(root, currentAnswers(root))).toEqual([]);
    expect(env(root, 'apps/auth/api/.env').BETTER_AUTH_SECRET).toBe('S');
  });

  it('writes a password with special characters that reads back the same, in 4 equal URLs', () => {
    const root = exampleRoot();
    const password = 'p@ss:/# %';
    applyEnvChanges(root, planEnvChanges(root, { ...DEFAULT_ANSWERS, password }));
    expect(currentAnswers(root).password).toBe(password);
    const urls = [
      env(root, 'apps/auth/api/.env').DATABASE_URL,
      env(root, 'apps/sales/api/.env').DATABASE_URL,
      env(root, 'apps/sales/tasks/.env').DATABASE_URL,
      env(root, 'packages/backend/platform/migrator/.env').MIGRATIONS_DATABASE_URL,
    ];
    expect(new Set(urls).size).toBe(1);
  });

  it('keeps the values of an existing file it does not ask about', () => {
    const root = exampleRoot();
    applyEnvChanges(root, planEnvChanges(root, DEFAULT_ANSWERS));
    const file = join(root, 'apps/sales/api/.env');
    writeFileSync(file, `${readFileSync(file, 'utf8')}ANTHROPIC_API_KEY=sk-1\nLOG_LEVEL=info\n`);
    const before = readFileSync(file, 'utf8');
    const changes = planEnvChanges(root, { ...currentAnswers(root), redisUrl: 'redis://cache:6380' });
    const salesApi = changes.find((change) => change.file === 'apps/sales/api/.env');
    expect(salesApi).toEqual({ file: 'apps/sales/api/.env', action: 'update', values: { REDIS_URL: 'redis://cache:6380' } });
    applyEnvChanges(root, changes);
    expect(readFileSync(file, 'utf8')).toBe(before.replace('REDIS_URL=redis://redis.dafne.localhost:6379', 'REDIS_URL=redis://cache:6380'));
  });

  it('removes the admin from SUPER_ADMIN_EMAILS without super-admin, keeping the others', () => {
    const root = exampleRoot();
    applyEnvChanges(root, planEnvChanges(root, DEFAULT_ANSWERS));
    const file = join(root, 'apps/auth/api/.env');
    writeFileSync(file, readFileSync(file, 'utf8').replace(/^SUPER_ADMIN_EMAILS=.*$/m, 'SUPER_ADMIN_EMAILS=a@x.it,admin@example.com'));
    const changes = planEnvChanges(root, { ...currentAnswers(root), superAdmin: false });
    expect(changes.find((change) => change.file === 'apps/auth/api/.env')?.values).toEqual({ SUPER_ADMIN_EMAILS: 'a@x.it' });
  });

  it('reads own services back from a non-compose superuser URL', () => {
    const root = exampleRoot();
    const answers = { ...DEFAULT_ANSWERS, services: 'own' as const, adminDatabaseUrl: 'postgres://pg:x@pg.example.com:6543/postgres' };
    applyEnvChanges(root, planEnvChanges(root, answers));
    expect(currentAnswers(root)).toEqual(answers);
  });
});
