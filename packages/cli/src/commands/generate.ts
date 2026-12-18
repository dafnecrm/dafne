import * as p from '@clack/prompts';
import { Command } from 'commander';
import { FsTree } from 'nx/src/generators/tree.js';
import { Changes } from '../core/changes.ts';
import { findFrontendTarget, frontendLibs, libName } from '../core/frontend-target.ts';
import { DEFAULT_ID_LENGTH, ID_TYPES, idSpec, type IdSpec, type IdType } from '../core/id.ts';
import { closest, resourceNames, words } from '../core/names.ts';
import { findWorkspaceRoot, runNx } from '../core/nx.ts';
import { appDir, backendApps, contractAreaOf, frontendApps, knownAreas, DEFAULT_APP, DEFAULT_AREA, libPath, tableAreas, DEFAULT_FRONTEND_APP, frontendApp, frontendAreaOf, frontendLibPath, resourceArea } from '../core/workspace.ts';
import { FIELD_SPEC_HELP, formatFieldSpec, parseFieldSpec } from '../fields/parse.ts';
import { backendLibs, resourceBackendApps, tableFile } from '../pieces/backend.ts';
import { crudResources, findPartition, partitionTable, unknownResourceMessage } from '../wiring/changelog.ts';
import { askNewFields, cancelled, interactive } from './field-prompts.ts';

/*
 * `dafne g <kind> [name]`: asks for what's missing, then runs the generator
 * of this package with the same name, through `nx g @dafne/cli:<kind>`.
 */

const KINDS = {
  'backend-resource': { hint: 'contract + table + lib with service and controller', placeholder: 'invoice' },
  'backend-changelog': { hint: "a resource's change log: its writes, GET :id/changes, optionally its own partition", placeholder: 'invoice' },
  'backend-fsm': { hint: "a resource's state machine: status column, states, transition, POST :id/status", placeholder: 'invoice' },
  'backend-lib': { hint: 'an empty Nest lib in packages/backend/<area>', placeholder: 'reports' },
  'backend-area': { hint: 'a backend area: packages/backend/<name>, its boundaries and its schema package', placeholder: 'service' },
  'backend-app': { hint: 'a NestJS app in apps/, with its area\'s database, sign-in and permissions', placeholder: 'worker' },
  contract: { hint: 'Zod schemas and response types in packages/contracts', placeholder: 'invoice' },
  'frontend-resource': { hint: 'the pages of a resource: list, detail, form, actions, data, sidebar link', placeholder: 'invoice' },
  'frontend-list': { hint: 'the list page of a resource', placeholder: 'invoice' },
  'frontend-detail': { hint: 'the detail page of a resource', placeholder: 'invoice' },
  'frontend-form': { hint: 'the create/edit form of a resource', placeholder: 'invoice' },
  'frontend-actions': { hint: 'server actions, form schema and delete dialog of a resource', placeholder: 'invoice' },
  'frontend-data': { hint: 'API types, fetchers and table config of a resource', placeholder: 'invoice' },
  'frontend-nav': { hint: "a resource's sidebar link", placeholder: 'invoice' },
  'frontend-lib': { hint: 'an empty lib in packages/frontend/<area> used by a frontend app, or an existing lib wired into one', placeholder: 'charts' },
  'frontend-app': { hint: 'a Next.js app in apps/', placeholder: 'billing-web' },
} as const;
type Kind = keyof typeof KINDS;

/** Kinds named after a resource (singular or plural). */
const RESOURCE_KINDS: Kind[] = ['backend-resource', 'backend-changelog', 'backend-fsm', 'contract', 'frontend-resource', 'frontend-list', 'frontend-detail', 'frontend-form', 'frontend-actions', 'frontend-data', 'frontend-nav'];
/** Kinds with an --app: a backend app, or a frontend one. */
const BACKEND_APP_KINDS: Kind[] = ['backend-resource', 'backend-changelog', 'backend-fsm', 'backend-lib'];
const FRONTEND_APP_KINDS: Kind[] = ['frontend-resource', 'frontend-list', 'frontend-detail', 'frontend-form', 'frontend-actions', 'frontend-data', 'frontend-nav', 'frontend-lib'];
/** Kinds that go into the app or into a frontend lib (--lib); backend-resource takes --lib too, a backend lib. */
const LIB_KINDS: Kind[] = ['frontend-resource', 'frontend-list', 'frontend-detail', 'frontend-form', 'frontend-actions', 'frontend-data'];
/** Kinds with --icon, and with --section/--admin. */
const ICON_KINDS: Kind[] = ['frontend-resource', 'frontend-list', 'frontend-nav'];
const SECTION_KINDS: Kind[] = ['frontend-resource', 'frontend-nav'];

interface GenerateOptions {
  app?: string;
  lib?: string;
  area?: string;
  field?: string[];
  idType?: string;
  idLength?: string;
  changelog?: boolean;
  partition?: boolean;
  permissions?: boolean;
  tables?: boolean;
  port?: string;
  backendUrl?: string;
  appName?: string;
  icon?: string;
  section?: string;
  admin?: boolean;
  dryRun?: boolean;
  force?: boolean;
  yes?: boolean;
  statuses?: string;
  initial?: string;
}

/** Whether a resource's table exists (in any schema package), on disk. */
function tableExists(root: string, name: string): boolean {
  const changes = new Changes(new FsTree(root, false));
  return changes.exists(tableFile(changes, resourceNames(name)));
}

const AREA_HINTS: Record<string, string> = {
  core: 'shared by every app (customers, products…)',
  sales: 'the sales app',
  auth: 'users, groups, sessions, permissions',
  platform: 'infrastructure, no tables (crud, fsm, logging…)',
};

/**
 * The area of a new backend lib: --area, or asked (unless -y: sales).
 * `tables`: only the areas with a schema package of tables (a resource).
 */
async function backendArea(root: string, options: GenerateOptions, tables: boolean): Promise<string | undefined> {
  const changes = new Changes(new FsTree(root, false));
  const areas = tables ? tableAreas(changes) : knownAreas(changes);
  if (options.area) {
    if (!areas.includes(options.area)) {
      throw new Error(`--area must be one of: ${areas.join(', ')}.`);
    }
    return options.area;
  }
  if (!interactive(options)) {
    return undefined;
  }
  return cancelled<string>(
    await p.select<string>({
      message: 'Which area?',
      initialValue: DEFAULT_AREA,
      options: areas.map((area) => ({ value: area, label: area, hint: AREA_HINTS[area] ?? `packages/backend/${area}` })),
    }),
  );
}

/**
 * The area of a new frontend lib: --area, or asked (unless -y: the
 * generator's default), starting from `initial` (default sales).
 */
async function frontendArea(root: string, options: GenerateOptions, initial = DEFAULT_AREA): Promise<string | undefined> {
  const areas = knownAreas(new Changes(new FsTree(root, false)));
  if (options.area) {
    if (!areas.includes(options.area)) {
      throw new Error(`--area must be one of: ${areas.join(', ')}.`);
    }
    return options.area;
  }
  if (!interactive(options)) {
    return undefined;
  }
  return cancelled<string>(
    await p.select<string>({
      message: 'Which area?',
      initialValue: areas.includes(initial) ? initial : DEFAULT_AREA,
      options: areas.map((area) => ({ value: area, label: area, hint: `packages/frontend/${area}` })),
    }),
  );
}

/**
 * The app to generate into (a new lib's, a resource's pages): --app
 * (checked), or asked among the workspace's backend or frontend apps when
 * there is more than one (unless -y: undefined, the generator's default).
 */
async function askApp(
  root: string,
  options: GenerateOptions,
  side: 'backend' | 'frontend',
  message = 'Which app should the lib be added to?',
): Promise<string | undefined> {
  const changes = new Changes(new FsTree(root, false));
  const apps = side === 'backend' ? backendApps(changes) : frontendApps(changes);
  if (options.app) {
    if (!apps.includes(options.app)) {
      throw new Error(`--app must be one of the ${side} apps: ${apps.join(', ')}.`);
    }
    return options.app;
  }
  if (!interactive(options) || apps.length < 2) {
    return undefined;
  }
  const initial = side === 'backend' ? DEFAULT_APP : DEFAULT_FRONTEND_APP;
  return cancelled<string>(
    await p.select<string>({
      message,
      initialValue: apps.includes(initial) ? initial : apps[0],
      options: apps.map((app) => ({ value: app, label: app, hint: appDir(app) })),
    }),
  );
}

/** Whether a new area has tables of its own: --tables / --no-tables, or asked (unless -y: yes). */
async function areaTables(options: GenerateOptions): Promise<boolean> {
  if (options.tables !== undefined) {
    return options.tables;
  }
  if (!interactive(options)) {
    return true;
  }
  return cancelled<boolean>(
    await p.confirm({
      message: 'Does it have tables of its own (a schema package, @dafne/backend-database-<area>)?',
      initialValue: true,
    }),
  );
}

async function askKind(value: string | undefined, options: GenerateOptions): Promise<Kind> {
  if (value) {
    if (!(value in KINDS)) {
      throw new Error(`"${value}" isn't one of: ${Object.keys(KINDS).join(', ')}.`);
    }
    return value as Kind;
  }
  if (!interactive(options)) {
    throw new Error(`Missing argument: pick one of ${Object.keys(KINDS).join(', ')}.`);
  }
  return cancelled<Kind>(
    await p.select<Kind>({
      message: 'What do you want to generate?',
      options: (Object.keys(KINDS) as Kind[]).map((key) => ({ value: key, label: key, hint: KINDS[key].hint })),
    }),
  );
}

async function askName(value: string | undefined, kind: Kind, options: GenerateOptions): Promise<string> {
  if (value) {
    return value;
  }
  if (!interactive(options)) {
    throw new Error('Missing argument: the name.');
  }
  return cancelled<string>(
    await p.text({
      message: RESOURCE_KINDS.includes(kind) ? 'Resource name (singular or plural)' : 'Name',
      placeholder: KINDS[kind].placeholder,
      validate: (input) => (input?.trim() ? undefined : 'Required'),
    }),
  ).trim();
}

/** The fields of a new resource: from --field, or asked (unless -y). */
async function resourceFields(root: string, name: string, options: GenerateOptions): Promise<string[]> {
  if (options.field?.length) {
    return options.field.map((text) => formatFieldSpec(parseFieldSpec(text)));
  }
  if (!interactive(options)) {
    return [];
  }
  // The prompts read the workspace (tables, ref targets) as it is on disk.
  const changes = new Changes(new FsTree(root, false));
  if (changes.exists(tableFile(changes, resourceNames(name)))) {
    return [];
  }
  const now = cancelled<boolean>(await p.confirm({ message: 'Add the fields of the table now?', initialValue: true }));
  if (!now) {
    return [];
  }
  return (await askNewFields(changes, name)).map(formatFieldSpec);
}

const ID_HINTS: Record<IdType, string> = {
  serial: 'an integer the database picks (default)',
  uuid: 'a random uuid the database picks',
  varchar: 'text of a given length, random by default',
};

/** The id of a new resource: from --id-type/--id-length, or asked (unless -y). */
async function resourceId(root: string, name: string, options: GenerateOptions): Promise<IdSpec> {
  const length = (value: string | undefined) => {
    if (value === undefined) {
      return undefined;
    }
    if (!/^[1-9]\d*$/.test(value)) {
      throw new Error('--id-length must be a positive whole number.');
    }
    return Number(value);
  };
  const ask = interactive(options) && !tableExists(root, name);
  let type = options.idType;
  if (!type && ask) {
    type = cancelled<IdType>(
      await p.select<IdType>({
        message: 'Type of the id',
        initialValue: 'serial',
        options: ID_TYPES.map((value) => ({ value, label: value, hint: ID_HINTS[value] })),
      }),
    );
  }
  let idLength = length(options.idLength);
  if (type === 'varchar' && idLength === undefined && ask) {
    idLength = Number(
      cancelled<string>(
        await p.text({
          message: 'Length of the id',
          initialValue: String(DEFAULT_ID_LENGTH),
          validate: (input) => (/^[1-9]\d*$/.test(input?.trim() ?? '') && Number(input) <= 255 ? undefined : 'A whole number from 1 to 255'),
        }),
      ).trim(),
    );
  }
  return idSpec(type, idLength);
}

/**
 * Whether a new resource keeps a change log: --changelog / --no-changelog,
 * or asked (unless -y, or the resource exists already: no).
 */
async function resourceChangelog(root: string, name: string, options: GenerateOptions): Promise<boolean> {
  if (options.changelog !== undefined) {
    return options.changelog;
  }
  if (!interactive(options) || tableExists(root, name)) {
    return false;
  }
  return cancelled<boolean>(
    await p.confirm({
      message: `Keep a change log of ${resourceNames(name).p.lower} (creates, updates, deletes, and GET :id/changes)?`,
      initialValue: true,
    }),
  );
}

/**
 * Whether a logged resource gets a partition of changelog.change of its
 * own: --partition / --no-partition, or asked (unless -y: no, its rows go
 * to change_default). Not asked when it has one already.
 */
async function changelogPartition(root: string, name: string, options: GenerateOptions): Promise<boolean> {
  if (options.partition !== undefined) {
    return options.partition;
  }
  const names = resourceNames(name);
  if (!interactive(options) || findPartition(new Changes(new FsTree(root, false)), names)) {
    return false;
  }
  return cancelled<boolean>(
    await p.confirm({
      message: `Give ${names.p.lower} a partition of the change log of their own (changelog.${partitionTable(names)})? Worth it for a resource with many changes; otherwise its rows go to change_default.`,
      initialValue: false,
    }),
  );
}

/**
 * The resource of `backend-changelog` and `backend-fsm`, checked before anything is asked:
 * as given when it exists; else picked from the resources (the closest
 * first) when interactive; else an error naming the closest one.
 */
async function changelogResource(root: string, name: string, options: GenerateOptions): Promise<string> {
  const resources = crudResources(new Changes(new FsTree(root, false)));
  const asked = resourceNames(name).p.kebab;
  if (resources.includes(asked)) {
    return name;
  }
  if (!interactive(options) || !resources.length || asked === 'users') {
    throw new Error(unknownResourceMessage(name, resources));
  }
  const guess = closest([words(name).join('-'), asked], resources);
  p.log.warn(`No resource "${name}" (no service for ${asked}).`);
  return cancelled<string>(
    await p.select<string>({
      message: 'Which resource?',
      initialValue: guess ?? resources[0],
      options: resources.map((value) => ({ value, label: value, hint: value === guess ? 'closest' : undefined })),
    }),
  );
}

/**
 * The statuses of `backend-fsm`: --statuses, or none when the table has a
 * status column (its values), or asked (unless -y: the generator fails).
 */
async function fsmStatuses(root: string, name: string, options: GenerateOptions): Promise<string[]> {
  if (options.statuses) {
    return options.statuses.split(',').map((value) => value.trim()).filter(Boolean);
  }
  const changes = new Changes(new FsTree(root, false));
  const source = changes.read(tableFile(changes, resourceNames(name))) ?? '';
  if (/\bstatus\s*:/.test(source) || !interactive(options)) {
    return [];
  }
  const answer = cancelled<string>(
    await p.text({
      message: 'Statuses, in order (each moves to the next, the last is final; edit <singular>.states.ts after)',
      placeholder: 'draft,open,closed',
      validate: (value) => ((value ?? '').split(',').filter((v) => v.trim()).length < 2 ? 'At least two, separated by commas.' : undefined),
    }),
  );
  return answer.split(',').map((value) => value.trim()).filter(Boolean);
}

const NEW_LIB = '\0new';

/**
 * The lib a resource's frontend goes into (undefined: the app): --lib, or
 * none when the resource already has a place (the generator finds it), or
 * asked: the app, an existing lib or a new one (unless -y: the app).
 */
async function frontendLibOf(root: string, kind: Kind, name: string, options: GenerateOptions): Promise<string | undefined> {
  if (!LIB_KINDS.includes(kind)) {
    return undefined;
  }
  if (options.lib) {
    return libName(options.lib);
  }
  const app = options.app ?? DEFAULT_FRONTEND_APP;
  const changes = new Changes(new FsTree(root, false));
  const names = resourceNames(name);
  const found = findFrontendTarget(changes, names, app);
  if (found) {
    if (interactive(options)) {
      p.log.info(`The frontend of ${names.p.kebab} is in ${found.kind === 'app' ? frontendApp(app) : found.root}: generating there.`);
    }
    return undefined;
  }
  if (!interactive(options)) {
    return undefined;
  }
  const where = cancelled<'app' | 'lib'>(
    await p.select<'app' | 'lib'>({
      message: 'Where should the code go?',
      initialValue: 'app',
      options: [
        { value: 'app', label: frontendApp(app), hint: 'pages, data and components in the app' },
        { value: 'lib', label: 'a frontend lib', hint: 'data, actions, components and texts in packages/frontend/<area>; the pages stay in the app' },
      ],
    }),
  );
  if (where === 'app') {
    return undefined;
  }
  const choice = cancelled<string>(
    await p.select<string>({
      message: 'Which lib?',
      initialValue: NEW_LIB,
      options: [
        { value: NEW_LIB, label: 'a new lib', hint: 'packages/frontend/<area>/<name>' },
        ...frontendLibs(changes).map((lib) => ({ value: lib, label: lib, hint: frontendLibPath(changes, lib) })),
      ],
    }),
  );
  if (choice !== NEW_LIB) {
    return choice;
  }
  const lib = cancelled<string>(
    await p.text({
      message: 'Name of the lib',
      initialValue: names.p.kebab,
      validate: (input) => {
        try {
          const lib = libName(input ?? '');
          return frontendAreaOf(changes, lib) ? `${frontendLibPath(changes, lib)} exists: pick it from the list` : undefined;
        } catch (error) {
          return (error as Error).message;
        }
      },
    }),
  );
  return libName(lib);
}

/**
 * The backend lib a new resource's module goes into (undefined: a lib of its
 * own): --lib, or asked (unless -y, or the resource exists already).
 */
async function backendLibOf(root: string, name: string, options: GenerateOptions): Promise<string | undefined> {
  if (options.lib) {
    return libName(options.lib);
  }
  const changes = new Changes(new FsTree(root, false));
  const names = resourceNames(name);
  if (!interactive(options) || changes.exists(tableFile(changes, names))) {
    return undefined;
  }
  const choice = cancelled<string>(
    await p.select<string>({
      message: 'Where should the module go?',
      initialValue: NEW_LIB,
      options: [
        { value: NEW_LIB, label: 'a new lib', hint: `packages/backend/<area>/${names.p.kebab}` },
        ...backendLibs(changes)
          .filter((lib) => lib !== names.p.kebab)
          .map((lib) => ({ value: lib, label: lib, hint: `${libPath(changes, lib)}/src/${names.p.kebab}` })),
      ],
    }),
  );
  return choice === NEW_LIB ? undefined : choice;
}

export function generateCommand() {
  return new Command('generate')
    .alias('g')
    .description('Generate backend and frontend code: resources, their parts, libs, apps, contracts (Nx generators of @dafne/cli)')
    .argument('[kind]', Object.keys(KINDS).join(' | '))
    .argument('[name]', 'name: a resource or contract is singular or plural (invoice), a lib or app as it is')
    .option(
      '--app <name>',
      `the app to generate into (apps/<area>/<name>): backend-lib, backend-resource (default ${DEFAULT_APP}); backend-changelog, backend-fsm (default the app the resource's lib is in, asked when several); frontend-resource and its parts, frontend-lib (default ${DEFAULT_FRONTEND_APP})`,
    )
    .option(
      '--area <area>',
      'backend-resource, backend-lib, frontend-lib, frontend-resource and its parts but nav: area of the new lib, packages/backend/<area> or packages/frontend/<area> (core, sales…, an area of tools/boundaries.mjs; asked when interactive; default sales, for a frontend resource the area of its backend). backend-app: the area of its database and sign-in (default the name\'s first word; created when missing). contract: its folder, packages/contracts/src/<area> (default its backend\'s area, else asked)',
    )
    .option(
      '--lib <name>',
      'frontend-resource and its parts but nav: the frontend lib (packages/frontend/<area>/<name>, created if missing) for the data, actions, components and texts; the pages stay in the app (default: where the resource is, else asked, else the app). backend-resource: an existing backend lib for the module (packages/backend/<area>/<name>/src/<plural>; default: asked, else a new lib)',
    )
    .option('--field <spec>', `backend-resource: a field of the new table, repeatable: ${FIELD_SPEC_HELP}`, (value: string, previous: string[] = []) => [
      ...previous,
      value,
    ])
    .option('--id-type <type>', `backend-resource: type of the id, ${ID_TYPES.join(' | ')} (default serial)`)
    .option('--id-length <n>', `backend-resource: length of a varchar id (default ${DEFAULT_ID_LENGTH})`)
    .option('--changelog', 'backend-resource: keep a change log of it (asked when interactive)')
    .option('--no-changelog', 'backend-resource: no change log')
    .option('--partition', 'backend-changelog, backend-resource with a change log: a partition of changelog.change of its own (asked when interactive)')
    .option('--no-partition', 'backend-changelog, backend-resource: no partition of its own (its rows go to change_default)')
    .option('--permissions', 'backend-resource: its writes need its permissions, given to all users by a migration (the default)')
    .option('--no-permissions', 'backend-resource: no permissions (any signed-in user writes; no @Can, catalog entry or migration)')
    .option('--tables', 'backend-area: a schema package for its tables (the default; asked when interactive)')
    .option('--no-tables', 'backend-area: no tables, so no schema package (libs only)')
    .option('--statuses <list>', 'backend-fsm: the statuses, comma-separated, in order (asked when the table has no status column)')
    .option('--initial <status>', 'backend-fsm: the status a new record is born in (default the first)')
    .option('--port <port>', 'backend-app, frontend-app: default port')
    .option('--backend-url <url>', "frontend-app: the app's API (BACKEND_URL)")
    .option('--app-name <name>', 'frontend-app: its name in app_access (APP_NAME; default the name without -web)')
    .option('--icon <name>', 'frontend-resource, frontend-list, frontend-nav: lucide-react icon (e.g. ReceiptIcon)')
    .option('--section <title>', 'frontend-resource, frontend-nav: sidebar section (created if missing; default CRM, or Admin with --admin)')
    .option('--admin', 'frontend-resource, frontend-nav: put the link in an admin-only section')
    .option('--dry-run', 'show what would change, write nothing')
    .option('--force', 'overwrite files that already exist')
    .option('-y, --yes', 'never prompt; fail when an argument is missing')
    .addHelpText(
      'after',
      `
Examples:
  dafne g backend-resource invoice --field number:string:length=20:required:unique \\
    --field status:enum:values=draft|sent|paid:default=draft --field customer:ref:to=customers
  dafne g backend-resource payment --id-type uuid
  dafne g backend-resource voucher --id-type varchar --id-length 12
  dafne g backend-resource sales-order-type --lib sales-orders   # in packages/backend/sales/sales-orders/src/sales-order-types
  dafne g frontend-resource invoice --icon ReceiptIcon
  dafne g frontend-resource invoice --lib invoices   # in packages/frontend/sales/invoices
  dafne g frontend-detail invoice          # one part (and the parts it needs), where the resource is
  dafne g backend-resource invoice --changelog --partition
  dafne g backend-resource note --no-permissions   # writes open to any signed-in user
  dafne g backend-changelog customer            # asks whether it gets a partition of its own
  dafne g backend-changelog customer --partition   # on a logged resource: only the partition
  dafne g backend-fsm invoice --statuses draft,sent,paid   # then edit invoice.states.ts
  dafne g backend-lib reports
  dafne g backend-area service            # packages/backend/service, schema "service"
  dafne g backend-lib reports --area service
  dafne g backend-app billing-api --port 3002   # area billing, created if missing
  dafne g backend-app reports --area sales
  dafne g frontend-app billing-web --port 4001   # APP_NAME=billing
  dafne g frontend-lib charts --app billing-web
  dafne g frontend-lib charts --area core   # packages/frontend/core/charts
  dafne g frontend-lib user-groups --app billing-web   # an existing lib: wired into the app, with its texts
  dafne g contract report

Same as: nx g @dafne/cli:<kind> <name> ...`,
    )
    .action(async (kindArg: string | undefined, nameArg: string | undefined, options: GenerateOptions) => {
      const root = findWorkspaceRoot();
      if (interactive(options)) {
        p.intro('dafne generate');
      }
      const kind = await askKind(kindArg, options);
      let name = await askName(nameArg, kind, options);
      if (kind === 'backend-changelog' || kind === 'backend-fsm') {
        name = await changelogResource(root, name, options);
      }
      const only = (option: string, kinds: Kind[], set: unknown) => {
        if (set !== undefined && !kinds.includes(kind)) {
          throw new Error(`${option} is only for ${kinds.join(', ')}.`);
        }
      };
      only('--field', ['backend-resource'], options.field);
      only('--id-type', ['backend-resource'], options.idType);
      only('--id-length', ['backend-resource'], options.idLength);
      only('--changelog', ['backend-resource'], options.changelog);
      only('--partition', ['backend-resource', 'backend-changelog'], options.partition);
      only('--permissions', ['backend-resource'], options.permissions);
      only('--app', [...BACKEND_APP_KINDS, ...FRONTEND_APP_KINDS], options.app);
      only('--lib', [...LIB_KINDS, 'backend-resource'], options.lib);
      only('--area', ['backend-resource', 'backend-lib', 'backend-app', 'contract', 'frontend-lib', ...LIB_KINDS], options.area);
      only('--tables', ['backend-area'], options.tables);
      only('--statuses', ['backend-fsm'], options.statuses);
      only('--initial', ['backend-fsm'], options.initial);
      only('--port', ['backend-app', 'frontend-app'], options.port);
      only('--backend-url', ['frontend-app'], options.backendUrl);
      only('--app-name', ['frontend-app'], options.appName);
      only('--icon', ICON_KINDS, options.icon);
      only('--section', SECTION_KINDS, options.section);
      only('--admin', SECTION_KINDS, options.admin);

      const args = ['g', `@dafne/cli:${kind}`, name, '--no-interactive'];
      let app = options.app;
      if (kind === 'backend-resource') {
        const backend = await backendLibOf(root, name, options);
        if (backend) {
          args.push(`--lib=${backend}`);
        }
        // A new lib (and its table) goes into an area; an existing lib's is its own.
        const area = backend || tableExists(root, name) ? options.area : await backendArea(root, options, true);
        if (area) {
          args.push(`--area=${area}`);
        }
        // A new lib: which app it goes into.
        if (!backend && !tableExists(root, name)) {
          app = await askApp(root, options, 'backend');
        }
        const id = await resourceId(root, name, options);
        if (id.type !== 'serial') {
          args.push(`--idType=${id.type}`);
        }
        if (id.length !== undefined) {
          args.push(`--idLength=${id.length}`);
        }
        for (const spec of await resourceFields(root, name, options)) {
          args.push(`--fields=${spec}`);
        }
        if (await resourceChangelog(root, name, options)) {
          args.push('--changelog');
          if (await changelogPartition(root, name, options)) {
            args.push('--partition');
          }
        } else if (options.partition) {
          throw new Error('--partition is only with --changelog.');
        }
        if (options.permissions === false) {
          args.push('--permissions=false');
        }
      }
      // A new contract goes into its backend's area, else the one given or asked.
      if (kind === 'contract') {
        const changes = new Changes(new FsTree(root, false));
        const plural = resourceNames(name).p.kebab;
        const area = contractAreaOf(changes, plural) || resourceArea(changes, plural) ? options.area : await backendArea(root, options, false);
        if (area) {
          args.push(`--area=${area}`);
        }
      }
      if (kind === 'backend-lib') {
        const area = await backendArea(root, options, false);
        if (area) {
          args.push(`--area=${area}`);
        }
        app = await askApp(root, options, 'backend');
      }
      // Its area as given: the generator defaults to the name's first word, and creates a missing one.
      if (kind === 'backend-app' && options.area) {
        args.push(`--area=${options.area}`);
      }
      if (kind === 'backend-area' && !(await areaTables(options))) {
        args.push('--tables=false');
      }
      // An existing resource: the app its lib is in, asked when several.
      if ((kind === 'backend-changelog' || kind === 'backend-fsm') && !app && interactive(options)) {
        const apps = resourceBackendApps(new Changes(new FsTree(root, false)), resourceNames(name));
        if (apps.length > 1) {
          app = cancelled<string>(
            await p.select<string>({
              message: 'Which app is it for?',
              initialValue: apps.includes(DEFAULT_APP) ? DEFAULT_APP : apps[0],
              options: apps.map((value) => ({ value, label: value, hint: appDir(value) })),
            }),
          );
        }
      }
      if (kind === 'backend-changelog' && (await changelogPartition(root, name, options))) {
        args.push('--partition');
      }
      if (kind === 'backend-fsm') {
        const statuses = await fsmStatuses(root, name, options);
        if (statuses.length) {
          args.push(`--statuses=${statuses.join(',')}`);
        }
        if (options.initial) {
          args.push(`--initial=${options.initial}`);
        }
      }
      if (kind === 'frontend-lib') {
        app = await askApp(root, options, 'frontend');
      } else if (FRONTEND_APP_KINDS.includes(kind)) {
        app = await askApp(root, options, 'frontend', 'Which app should the pages go into?');
      }
      if (app) {
        args.push(`--app=${app}`);
      }
      const lib = await frontendLibOf(root, kind, name, { ...options, app });
      if (lib) {
        args.push(`--lib=${lib}`);
        // A new lib goes into an area: its backend's, else asked.
        const changes = new Changes(new FsTree(root, false));
        if (!frontendAreaOf(changes, lib)) {
          const area = await frontendArea(root, options, resourceArea(changes, resourceNames(name).p.kebab));
          if (area) {
            args.push(`--area=${area}`);
          }
        }
      } else if (LIB_KINDS.includes(kind) && options.area) {
        throw new Error('--area is for a new lib (--lib).');
      }
      // A new lib goes into an area; an existing one is only wired into the app.
      if (kind === 'frontend-lib' && !frontendAreaOf(new Changes(new FsTree(root, false)), libName(name))) {
        const area = await frontendArea(root, options);
        if (area) {
          args.push(`--area=${area}`);
        }
      }
      if (options.port) {
        args.push(`--port=${options.port}`);
      }
      if (options.appName) {
        args.push(`--appName=${options.appName}`);
      }
      if (options.backendUrl) {
        args.push(`--backendUrl=${options.backendUrl}`);
      }
      if (options.icon) {
        args.push(`--icon=${options.icon}`);
      }
      if (options.section) {
        args.push(`--section=${options.section}`);
      }
      if (options.admin) {
        args.push('--admin');
      }
      if (options.force) {
        args.push('--force');
      }
      if (options.dryRun) {
        args.push('--dry-run');
      }

      if (interactive(options)) {
        p.log.step(`nx ${args.join(' ')}`);
      }
      process.exitCode = await runNx(root, args);
    });
}
