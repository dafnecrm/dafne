import { spawnSync } from 'node:child_process';
import * as p from '@clack/prompts';
import { Command } from 'commander';
import { startServices } from '../core/dev-services.ts';
import { canWriteEnvValue } from '../core/env-file.ts';
import { findWorkspaceRoot, runNx } from '../core/nx.ts';
import {
  applyEnvChanges,
  currentAnswers,
  DEFAULT_ANSWERS,
  type EnvChange,
  planEnvChanges,
  type SetupAnswers,
} from '../core/setup.ts';
import { interactive } from './field-prompts.ts';

/*
 * `dafne setup`: the first installation of an instance. It asks for the
 * services, the database and the admin, writes the 5 .env files (only the
 * keys it asks about, see core/setup.ts), then offers to start the
 * services, create the database and migrate it. Safe to run again: the
 * current files are the answers' defaults.
 */

const MIGRATOR = '@dafne/backend-migrator';
const MIN_NODE = 26;

/** The steps after the files: injected, so the flow is testable without Docker or a database. */
export interface SetupSteps {
  servicesUp(): Promise<boolean>;
  createDatabase(): Promise<boolean>;
  migrate(): Promise<boolean>;
}

export interface SetupIo {
  ask(current: SetupAnswers): Promise<SetupAnswers>;
  confirm(message: string): Promise<boolean>;
  log(line: string): void;
}

export interface ToolCheck {
  problems: string[];
  /** Only a Node that is too old stops setup. */
  fatal: boolean;
}

const succeeds = (command: string, args: string[]) => {
  const result = spawnSync(command, args, { encoding: 'utf8' });
  return !result.error && result.status === 0;
};

/** Node, Docker and mkcert, each problem with its one-line fix. */
export function checkTools(): ToolCheck {
  const problems: string[] = [];
  const major = Number(process.versions.node.split('.')[0]);
  const fatal = major < MIN_NODE;
  if (fatal) {
    problems.push(`Node ${process.versions.node}: Dafne needs Node ≥ ${MIN_NODE} (https://nodejs.org).`);
  }
  if (!succeeds('docker', ['info', '--format', '{{.ServerVersion}}'])) {
    problems.push('Docker is not running (or not installed): start it, or use your own PostgreSQL, Redis and Gotenberg.');
  }
  if (!succeeds('mkcert', ['-help'])) {
    problems.push('mkcert is not installed: the apps will be on http:// (brew install mkcert, then mkcert -install).');
  }
  return { problems, fatal };
}

/** A value as logged: passwords, keys and secrets hidden, and the password in a URL. */
function shown(key: string, value: string): string {
  if (/PASSWORD|SECRET|KEY/.test(key)) {
    return '•••';
  }
  return value.replace(/(\/\/[^:/@]*:)[^@/]*@/, '$1•••@');
}

function describeChange(change: EnvChange): string {
  const keys = Object.entries(change.values).map(([key, value]) => `  ${key}=${shown(key, value)}`);
  return [`${change.file} (${change.action})`, ...keys].join('\n');
}

/** The whole setup: checks, answers, files, then the steps. Returns the exit code. */
export async function runSetup(
  root: string,
  options: { yes?: boolean },
  io: SetupIo,
  steps: SetupSteps,
  tools: () => ToolCheck = checkTools,
): Promise<number> {
  const confirm = (message: string) => (options.yes ? Promise.resolve(true) : io.confirm(message));
  const check = tools();
  for (const problem of check.problems) {
    io.log(problem);
  }
  if (check.fatal) {
    return 1;
  }

  const current = currentAnswers(root);
  const answers = await io.ask(current);
  if (current.services === 'own' && answers.services === 'docker') {
    // Back to compose.yaml: its URLs, not the own servers' left in the files.
    answers.adminDatabaseUrl = DEFAULT_ANSWERS.adminDatabaseUrl;
    answers.redisUrl = DEFAULT_ANSWERS.redisUrl;
    answers.gotenbergUrl = DEFAULT_ANSWERS.gotenbergUrl;
  }
  const changes = planEnvChanges(root, answers);
  if (!changes.length) {
    io.log('The .env files are up to date.');
  } else {
    io.log(changes.map(describeChange).join('\n'));
    if (!(await confirm('Write these files?'))) {
      io.log('Nothing written.');
      return 0;
    }
    applyEnvChanges(root, changes);
  }

  const run: [string, () => Promise<boolean>][] = [
    ...(answers.services === 'docker'
      ? [['Start the services (PostgreSQL, Redis, Gotenberg)?', steps.servicesUp] as [string, () => Promise<boolean>]]
      : []),
    [`Create the database ${answers.database} and its owner ${answers.owner}?`, steps.createDatabase],
    ['Apply the migrations?', steps.migrate],
  ];
  for (const [message, step] of run) {
    if (!(await confirm(message))) {
      continue;
    }
    if (!(await step())) {
      io.log('That step failed: fix it, then run pnpm dafne setup again.');
      return 1;
    }
  }
  io.log(`Next: pnpm dafne dev, then sign in at https://sales-web.dafne.localhost as ${answers.adminEmail}`);
  return 0;
}

/** A prompt's answer; cancelling (Ctrl+C) stops setup. */
function answered<T>(value: T | symbol): T {
  if (p.isCancel(value)) {
    p.cancel('Setup cancelled: nothing more written.');
    process.exit(1);
  }
  return value as T;
}

type Validate = (value: string | undefined) => string | undefined;

const quotesOk: Validate = (value) => (canWriteEnvValue(value ?? '') ? undefined : "Not both ' and \" in one value");

const required: Validate = (value) => (value?.trim() ? undefined : 'Required');

const postgresUrl: Validate = (value) => {
  try {
    return /^postgres(ql)?:$/.test(new URL(value ?? '').protocol) ? undefined : 'A postgres:// URL';
  } catch {
    return 'A postgres:// URL';
  }
};

/** The questions, with the current answers as defaults. */
async function askAnswers(current: SetupAnswers): Promise<SetupAnswers> {
  const text = async (message: string, initialValue: string, validate: Validate = required) =>
    answered<string>(await p.text({ message, initialValue, validate }));
  /** A password: empty keeps the current one. */
  const secret = async (message: string, currentValue: string) =>
    answered<string>(
      await p.password({ message: `${message} (empty: keep the current one)`, validate: quotesOk }),
    ) || currentValue;

  const services = answered<SetupAnswers['services']>(
    await p.select<SetupAnswers['services']>({
      message: 'Services',
      initialValue: current.services,
      options: [
        { value: 'docker', label: 'Docker (compose.yaml)', hint: 'PostgreSQL, Redis, Gotenberg' },
        { value: 'own', label: 'My own PostgreSQL, Redis and Gotenberg' },
      ],
    }),
  );
  const answers = { ...current, services };
  if (services === 'own') {
    answers.adminDatabaseUrl = await text('PostgreSQL superuser URL (creates the database)', current.adminDatabaseUrl, postgresUrl);
    answers.redisUrl = await text('Redis URL', current.redisUrl);
    answers.gotenbergUrl = await text('Gotenberg URL (only PDFs need it)', current.gotenbergUrl);
  }
  answers.database = await text('Database name', current.database);
  answers.owner = await text('Database owner (created if missing)', current.owner);
  answers.password = await secret('Database owner password', current.password);
  answers.adminEmail = await text('Admin email (you sign in with it)', current.adminEmail);
  answers.adminPassword = await secret('Admin password', current.adminPassword);
  answers.superAdmin = answered<boolean>(
    await p.confirm({ message: 'Make the admin a super-admin?', initialValue: current.superAdmin }),
  );
  answers.resendApiKey =
    answered<string>(await p.password({ message: 'Resend API key (empty: keep the current one, or none)' })) ||
    current.resendApiKey;
  return answers;
}

export function setupCommand() {
  return new Command('setup')
    .description('First installation: write the .env files, then start the services, create the database and migrate it')
    .option('-y, --yes', "take the defaults and the current values, don't ask")
    .action(async (options: { yes?: boolean }) => {
      const root = findWorkspaceRoot();
      const asking = interactive(options);
      p.intro('dafne setup');
      const io: SetupIo = {
        ask: (current) => (asking ? askAnswers(current) : Promise.resolve(current)),
        confirm: async (message) => (asking ? answered<boolean>(await p.confirm({ message })) : true),
        log: (line) => p.log.info(line),
      };
      const steps: SetupSteps = {
        servicesUp: async () => {
          const outcome = await startServices(root);
          if (outcome.kind === 'started') {
            return true;
          }
          p.log.error(outcome.kind === 'failed' ? outcome.output : outcome.kind === 'no-docker' ? outcome.reason : 'No compose.yaml');
          return false;
        },
        createDatabase: async () => (await runNx(root, ['run', `${MIGRATOR}:create-database`])) === 0,
        migrate: async () => (await runNx(root, ['run', `${MIGRATOR}:migrate`])) === 0,
      };
      process.exitCode = await runSetup(root, { yes: !asking }, io, steps);
      p.outro(process.exitCode ? 'Setup stopped.' : 'Setup done.');
    });
}
