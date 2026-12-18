import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { runSetup, type SetupIo, type SetupSteps } from '../src/commands/setup.ts';
import { readEnv } from '../src/core/env-file.ts';
import { DEFAULT_ANSWERS, ENV_FILES, type SetupAnswers } from '../src/core/setup.ts';

const ROOT = join(import.meta.dirname, '..', '..', '..');

function exampleRoot(): string {
  const root = mkdtempSync(join(tmpdir(), 'dafne-setup-cmd-'));
  for (const file of ENV_FILES) {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    copyFileSync(join(ROOT, `${file}.example`), join(root, `${file}.example`));
  }
  return root;
}

const ANSWERS: SetupAnswers = { ...DEFAULT_ANSWERS, password: 'Zq9-owner-pw', adminPassword: 'Ad1-admin-pw', resendApiKey: 're_Real123' };

function fakeIo(answers: SetupAnswers, confirm: (message: string) => boolean = () => true) {
  const lines: string[] = [];
  const io: SetupIo = {
    ask: async () => answers,
    confirm: async (message) => confirm(message),
    log: (line) => lines.push(line),
  };
  return { io, lines };
}

function fakeSteps(results: Partial<Record<keyof SetupSteps, boolean>> = {}) {
  const calls: string[] = [];
  const step = (name: keyof SetupSteps) => async () => {
    calls.push(name);
    return results[name] ?? true;
  };
  const steps: SetupSteps = { servicesUp: step('servicesUp'), createDatabase: step('createDatabase'), migrate: step('migrate') };
  return { steps, calls };
}

const noProblems = () => ({ problems: [], fatal: false });

describe('runSetup', () => {
  it('writes the 5 files and runs services, database and migrations in order', async () => {
    const root = exampleRoot();
    const { io } = fakeIo(ANSWERS);
    const { steps, calls } = fakeSteps();
    expect(await runSetup(root, { yes: true }, io, steps, noProblems)).toBe(0);
    expect(ENV_FILES.every((file) => existsSync(join(root, file)))).toBe(true);
    expect(calls).toEqual(['servicesUp', 'createDatabase', 'migrate']);
  });

  it("doesn't start the compose services for own services", async () => {
    const root = exampleRoot();
    const { io } = fakeIo({ ...ANSWERS, services: 'own', adminDatabaseUrl: 'postgres://pg:x@pg.example.com:5432/postgres' });
    const { steps, calls } = fakeSteps();
    expect(await runSetup(root, {}, io, steps, noProblems)).toBe(0);
    expect(calls).toEqual(['createDatabase', 'migrate']);
  });

  it('switching from own services to Docker puts the compose URLs back', async () => {
    const root = exampleRoot();
    const own = { ...ANSWERS, services: 'own' as const, adminDatabaseUrl: 'postgres://pg:x@pg.corp:5432/postgres', redisUrl: 'redis://r.corp', gotenbergUrl: 'http://g.corp' };
    await runSetup(root, {}, fakeIo(own).io, fakeSteps().steps, noProblems);
    const io: SetupIo = { ...fakeIo(ANSWERS).io, ask: async (current) => ({ ...current, services: 'docker' }) };
    await runSetup(root, {}, io, fakeSteps().steps, noProblems);
    const migrator = readEnv(readFileSync(join(root, 'packages/backend/platform/migrator/.env'), 'utf8'));
    const salesApi = readEnv(readFileSync(join(root, 'apps/sales/api/.env'), 'utf8'));
    expect(migrator.ADMIN_DATABASE_URL).toBe(DEFAULT_ANSWERS.adminDatabaseUrl);
    expect(salesApi.REDIS_URL).toBe(DEFAULT_ANSWERS.redisUrl);
    expect(salesApi.GOTENBERG_URL).toBe(DEFAULT_ANSWERS.gotenbergUrl);
  });

  it('stops at the first step that fails', async () => {
    const root = exampleRoot();
    const { io } = fakeIo(ANSWERS);
    const { steps, calls } = fakeSteps({ createDatabase: false });
    expect(await runSetup(root, {}, io, steps, noProblems)).toBe(1);
    expect(calls).toEqual(['servicesUp', 'createDatabase']);
  });

  it('logs no password, key or secret', async () => {
    const root = exampleRoot();
    const { io, lines } = fakeIo(ANSWERS);
    await runSetup(root, {}, io, fakeSteps().steps, noProblems);
    const secret = readEnv(readFileSync(join(root, 'apps/auth/api/.env'), 'utf8')).BETTER_AUTH_SECRET;
    const log = lines.join('\n');
    for (const value of [ANSWERS.password, ANSWERS.adminPassword, ANSWERS.resendApiKey, secret]) {
      expect(log).not.toContain(value);
    }
  });

  it('writes nothing and runs nothing when the files are not confirmed', async () => {
    const root = exampleRoot();
    const { io } = fakeIo(ANSWERS, (message) => message !== 'Write these files?');
    const { steps, calls } = fakeSteps();
    expect(await runSetup(root, {}, io, steps, noProblems)).toBe(0);
    expect(ENV_FILES.some((file) => existsSync(join(root, file)))).toBe(false);
    expect(calls).toEqual([]);
  });

  it('stops on a fatal tool problem', async () => {
    const root = exampleRoot();
    const { io, lines } = fakeIo(ANSWERS);
    const { steps, calls } = fakeSteps();
    expect(await runSetup(root, {}, io, steps, () => ({ problems: ['Node 24: Dafne needs Node ≥ 26'], fatal: true }))).toBe(1);
    expect(lines.join('\n')).toContain('Node 24');
    expect(calls).toEqual([]);
  });
});
