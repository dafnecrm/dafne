import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { readEnv, setEnv } from './env-file.ts';

/*
 * `dafne setup`: from the answers to the .env files. Each file is created
 * from its .env.example when missing; otherwise only the keys setup asks
 * about change. The current files give the answers back, so a re-run
 * starts from them and changes nothing unless an answer changes.
 */

export const ENV_FILES = [
  'apps/auth/api/.env',
  'apps/auth/web/.env',
  'apps/sales/api/.env',
  'apps/sales/tasks/.env',
  'apps/sales/web/.env',
  'packages/backend/platform/migrator/.env',
] as const;

const [AUTH, , SALES_API, SALES_TASKS, , MIGRATOR] = ENV_FILES;

/** The host of the compose PostgreSQL: another one means "own services". */
const COMPOSE_DB_HOST = 'db.dafne.localhost';
/** The `.env.example` placeholders. */
const SECRET_PLACEHOLDER = 'change-me-at-least-32-characters-long';
const RESEND_PLACEHOLDER = 're_xxx';

export interface SetupAnswers {
  services: 'docker' | 'own';
  /** A superuser of the server (ADMIN_DATABASE_URL), which creates the database. */
  adminDatabaseUrl: string;
  redisUrl: string;
  gotenbergUrl: string;
  database: string;
  owner: string;
  password: string;
  adminEmail: string;
  adminPassword: string;
  superAdmin: boolean;
  /** Empty: the placeholder `re_xxx` stays. */
  resendApiKey: string;
}

export const DEFAULT_ANSWERS: SetupAnswers = {
  services: 'docker',
  adminDatabaseUrl: `postgres://postgres:secret@${COMPOSE_DB_HOST}:5432/postgres`,
  redisUrl: 'redis://redis.dafne.localhost:6379',
  gotenbergUrl: 'http://gotenberg.dafne.localhost:3100',
  database: 'dafne',
  owner: 'dafne',
  password: 'secret',
  adminEmail: 'admin@example.com',
  adminPassword: 'change-me',
  superAdmin: true,
  resendApiKey: '',
};

export interface EnvChange {
  file: string;
  action: 'create' | 'update';
  /** Only the keys whose value changes. */
  values: Record<string, string>;
}

/** The owner's URL: the admin URL's server and query, with the owner, its password and the database. */
export function ownerUrl(adminUrl: string, database: string, owner: string, password: string): string {
  const url = new URL(adminUrl);
  url.username = encodeURIComponent(owner);
  url.password = encodeURIComponent(password);
  url.pathname = `/${encodeURIComponent(database)}`;
  return url.toString();
}

/** The existing .env's values, or undefined when it's missing. */
function readExisting(root: string, file: string): Record<string, string> | undefined {
  const path = join(root, file);
  return existsSync(path) ? readEnv(readFileSync(path, 'utf8')) : undefined;
}

const emailList = (value: string | undefined) =>
  (value ?? '')
    .split(',')
    .map((email) => email.trim())
    .filter(Boolean);

/** The answers the current .env files hold, over the defaults. */
export function currentAnswers(root: string): SetupAnswers {
  const answers = { ...DEFAULT_ANSWERS };
  const migrator = readExisting(root, MIGRATOR);
  if (migrator?.ADMIN_DATABASE_URL) {
    answers.adminDatabaseUrl = migrator.ADMIN_DATABASE_URL;
    answers.services = new URL(migrator.ADMIN_DATABASE_URL).hostname === COMPOSE_DB_HOST ? 'docker' : 'own';
  }
  if (migrator?.MIGRATIONS_DATABASE_URL) {
    const url = new URL(migrator.MIGRATIONS_DATABASE_URL);
    answers.database = decodeURIComponent(url.pathname.slice(1)) || answers.database;
    answers.owner = decodeURIComponent(url.username) || answers.owner;
    answers.password = decodeURIComponent(url.password);
  }
  const auth = readExisting(root, AUTH);
  if (auth) {
    answers.redisUrl = auth.REDIS_URL || answers.redisUrl;
    answers.adminEmail = auth.ADMIN_EMAIL || answers.adminEmail;
    answers.adminPassword = auth.ADMIN_PASSWORD || answers.adminPassword;
    answers.superAdmin = emailList(auth.SUPER_ADMIN_EMAILS).includes(answers.adminEmail);
    if (auth.RESEND_API_KEY && auth.RESEND_API_KEY !== RESEND_PLACEHOLDER) {
      answers.resendApiKey = auth.RESEND_API_KEY;
    }
  }
  const salesApi = readExisting(root, SALES_API);
  if (salesApi?.GOTENBERG_URL) {
    answers.gotenbergUrl = salesApi.GOTENBERG_URL;
  }
  return answers;
}

/** The values setup wants in a file, given what the file holds now. */
function wantedValues(
  file: string,
  current: Record<string, string>,
  answers: SetupAnswers,
  secret: () => string,
): Record<string, string> {
  const databaseUrl = ownerUrl(answers.adminDatabaseUrl, answers.database, answers.owner, answers.password);
  const resend = answers.resendApiKey || RESEND_PLACEHOLDER;
  switch (file) {
    case AUTH: {
      const others = emailList(current.SUPER_ADMIN_EMAILS).filter((email) => email !== answers.adminEmail);
      const values: Record<string, string> = {
        DATABASE_URL: databaseUrl,
        REDIS_URL: answers.redisUrl,
        ADMIN_EMAIL: answers.adminEmail,
        ADMIN_PASSWORD: answers.adminPassword,
        SUPER_ADMIN_EMAILS: (answers.superAdmin ? [...others, answers.adminEmail] : others).join(','),
        RESEND_API_KEY: resend,
      };
      if (!current.BETTER_AUTH_SECRET || current.BETTER_AUTH_SECRET === SECRET_PLACEHOLDER) {
        values.BETTER_AUTH_SECRET = secret();
      }
      return values;
    }
    case SALES_API:
      return { DATABASE_URL: databaseUrl, REDIS_URL: answers.redisUrl, GOTENBERG_URL: answers.gotenbergUrl };
    case SALES_TASKS:
      return { DATABASE_URL: databaseUrl, REDIS_URL: answers.redisUrl, RESEND_API_KEY: resend };
    case MIGRATOR:
      return { MIGRATIONS_DATABASE_URL: databaseUrl, ADMIN_DATABASE_URL: answers.adminDatabaseUrl };
    default:
      return {};
  }
}

/** The text a file starts from: the existing .env, else its .env.example. */
function baseText(root: string, file: string): { text: string; action: EnvChange['action'] } {
  const path = join(root, file);
  if (existsSync(path)) {
    return { text: readFileSync(path, 'utf8'), action: 'update' };
  }
  return { text: readFileSync(`${path}.example`, 'utf8'), action: 'create' };
}

/** What to write: each file to create, and each file with a value that changes. */
export function planEnvChanges(
  root: string,
  answers: SetupAnswers,
  secret: () => string = () => randomBytes(32).toString('base64'),
): EnvChange[] {
  const changes: EnvChange[] = [];
  for (const file of ENV_FILES) {
    const { text, action } = baseText(root, file);
    const current = readEnv(text);
    const values = Object.fromEntries(
      Object.entries(wantedValues(file, current, answers, secret)).filter(([key, value]) => current[key] !== value),
    );
    if (action === 'create' || Object.keys(values).length) {
      changes.push({ file, action, values });
    }
  }
  return changes;
}

/** Writes the changes: each file from its current text (or its example), with the values set. */
export function applyEnvChanges(root: string, changes: EnvChange[]): void {
  for (const change of changes) {
    writeFileSync(join(root, change.file), setEnv(baseText(root, change.file).text, change.values));
  }
}
