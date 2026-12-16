import { idTemplate, type IdSpec } from '../core/id.ts';
import type { Changes } from '../core/changes.ts';
import type { ResourceNames } from '../core/names.ts';
import { render } from '../core/templates.ts';
import {
  areaOf,
  backendApp,
  backendApps,
  backendAreas,
  backendLib,
  BACKEND_LIBS,
  contractAreaOf,
  contractsDir,
  databaseLib,
  DEFAULT_APP,
  DEFAULT_AREA,
  libPath,
  PLATFORM_AREA,
  resourceArea,
  tableAreaOf,
  tablesDir,
  type WorkspaceFiles,
} from '../core/workspace.ts';
import { ensureDependency, exportNestedModule, wireContract, wireIntoLib, wireLib, wireTable } from '../wiring/backend.ts';
import type { Ctx, Piece } from './pieces.ts';

/** Whether a resource's module goes into another lib (`lib`) rather than one of its own. */
const nestedIn = ({ p }: ResourceNames, lib: string | undefined): lib is string => lib !== undefined && lib !== p.kebab;

/**
 * The folder of a resource's module: packages/backend/<area>/<plural>/src,
 * or packages/backend/<area>/<lib>/src/<plural>.
 */
export const resourceSrc = (files: WorkspaceFiles, names: ResourceNames, lib?: string, area?: string) =>
  nestedIn(names, lib)
    ? `${libPath(files, lib, area)}/src/${names.p.kebab}`
    : `${libPath(files, names.p.kebab, area)}/src`;

/** The backend libs (folders of packages/backend/<area> with a package.json), by name. */
export function backendLibs(changes: Changes): string[] {
  return backendAreas(changes)
    .flatMap((area) =>
      changes
        .list(`${BACKEND_LIBS}/${area}`)
        .filter((name) => changes.exists(`${backendLib(name, area)}/package.json`)),
    )
    .sort();
}
/**
 * A resource's contract: where it is (packages/contracts/src/<area>/<plural>.ts),
 * else in `area`, else in the area of its backend (table or lib), else DEFAULT_AREA.
 */
export const contractFile = (files: WorkspaceFiles, { p }: ResourceNames, area?: string) =>
  `${contractsDir(contractAreaOf(files, p.kebab) ?? area ?? resourceArea(files, p.kebab) ?? DEFAULT_AREA)}/${p.kebab}.ts`;
/**
 * A resource's table file: where it is (database-core, database-sales…),
 * else in the schema package of `area` (default DEFAULT_AREA).
 */
export const tableFile = (files: WorkspaceFiles, { p }: ResourceNames, area = DEFAULT_AREA) =>
  `${tablesDir(tableAreaOf(files, p.kebab) ?? area)}/${p.kebab}.ts`;

/**
 * A resource's service: in its own lib (packages/backend/<area>/<plural>/src),
 * or in a folder of another lib (…/<lib>/src/<plural>, e.g. items in
 * sales-orders). Its own lib's path when neither exists.
 */
export function serviceFile(changes: Changes, { p }: ResourceNames): string {
  const own = `${libPath(changes, p.kebab)}/src/${p.kebab}.service.ts`;
  if (changes.exists(own)) {
    return own;
  }
  for (const lib of backendLibs(changes)) {
    const nested = `${libPath(changes, lib)}/src/${p.kebab}/${p.kebab}.service.ts`;
    if (changes.exists(nested)) {
      return nested;
    }
  }
  return own;
}

/**
 * The backend apps a resource's lib is wired into (the lib's package in
 * their package.json): its own lib, or the one it's nested in.
 */
export function resourceBackendApps(changes: Changes, names: ResourceNames): string[] {
  const service = serviceFile(changes, names);
  if (!changes.exists(service)) {
    return [];
  }
  const source = changes.read(`${service.slice(0, service.indexOf('/src/'))}/package.json`);
  const pkg = source === undefined ? undefined : (JSON.parse(source) as { name?: string }).name;
  if (!pkg) {
    return [];
  }
  return backendApps(changes).filter((app) => {
    const json = changes.read(`${backendApp(app)}/package.json`);
    const deps = json === undefined ? {} : (JSON.parse(json) as { dependencies?: Record<string, string> }).dependencies ?? {};
    return pkg in deps;
  });
}

/**
 * The backend app of an existing resource: `app` when given, else the one its
 * lib is wired into (several: an error, pass --app), else DEFAULT_APP.
 */
export function resourceBackendApp(changes: Changes, names: ResourceNames, app?: string): string {
  if (app) {
    return app;
  }
  const apps = resourceBackendApps(changes, names);
  if (apps.length > 1) {
    throw new Error(`${names.p.kebab} is in ${apps.join(', ')}: pass --app.`);
  }
  return apps[0] ?? DEFAULT_APP;
}

/**
 * Renders templates/backend/<template>.ejs for a resource (serial id unless
 * `id` says otherwise), in `area` (its schema package, database-<area>;
 * `database`: whether the area has one, which a new lib depends on).
 * `permissions`: its writes need its permissions (@Can, PermissionsModule).
 */
export const renderBackend = (
  template: string,
  names: ResourceNames,
  id?: IdSpec,
  area = DEFAULT_AREA,
  database = area !== PLATFORM_AREA,
  permissions = true,
) => render(`backend/${template}`, { ...names, id: idTemplate(id), area, database, permissions });

const create = (ctx: Ctx, path: string, template: string) => {
  const area = ctxArea(ctx);
  ctx.changes.create(
    path,
    renderBackend(template, ctx.names, ctx.id, area, ctx.changes.exists(`${databaseLib(area)}/package.json`), ctx.permissions ?? true),
  );
};

/** The area of a resource's code: its lib's, when the lib exists, else the one asked. */
export const ctxArea = (ctx: Ctx) => (ctx.lib ? areaOf(ctx.changes, ctx.lib) : undefined) ?? ctx.area ?? DEFAULT_AREA;

export const backendPieces: Record<string, Piece> = {
  contract: {
    description: 'Zod request schemas and response types in packages/contracts',
    deps: [],
    marker: (n, ctx) => contractFile(ctx.changes, n, ctxArea(ctx)),
    generate(ctx) {
      const file = contractFile(ctx.changes, ctx.names, ctxArea(ctx));
      create(ctx, file, 'contract.ts');
      create(ctx, file.replace(/\.ts$/, '.spec.ts'), 'contract.spec.ts');
      wireContract(ctx.changes, file);
    },
  },
  table: {
    description: 'Drizzle table and relations in the schema package of its area (@dafne/backend-database-<area>)',
    deps: [],
    marker: (n, ctx) => tableFile(ctx.changes, n, ctxArea(ctx)),
    generate(ctx) {
      create(ctx, tableFile(ctx.changes, ctx.names, ctxArea(ctx)), 'table.ts');
      wireTable(ctx.changes, ctx.names, ctxArea(ctx));
    },
  },
  lib: {
    description: 'Nest lib (workspace package: module, index, package.json, tsconfig, vitest) registered in the app, or a module in another lib (lib)',
    deps: [],
    marker: (n, ctx) => `${resourceSrc(ctx.changes, n, ctx.lib, ctxArea(ctx))}/${n.p.kebab}.module.ts`,
    generate(ctx) {
      const { p } = ctx.names;
      if (nestedIn(ctx.names, ctx.lib)) {
        addToLib(ctx, ctx.lib);
        return;
      }
      const root = libPath(ctx.changes, p.kebab, ctxArea(ctx));
      create(ctx, `${root}/package.json`, 'package.json');
      create(ctx, `${root}/tsconfig.json`, 'tsconfig.json');
      create(ctx, `${root}/vitest.config.ts`, 'vitest.config.ts');
      create(ctx, `${root}/src/index.ts`, 'index.ts');
      create(ctx, `${root}/src/${p.kebab}.module.ts`, 'module.ts');
      wireLib(ctx.changes, ctx.names, ctx.app);
    },
  },
  service: {
    description: 'CRUD service with soft delete, and its unit test',
    deps: ['lib', 'contract', 'table'],
    marker: (n, ctx) => `${resourceSrc(ctx.changes, n, ctx.lib, ctxArea(ctx))}/${n.p.kebab}.service.ts`,
    generate(ctx) {
      const base = `${resourceSrc(ctx.changes, ctx.names, ctx.lib, ctxArea(ctx))}/${ctx.names.p.kebab}`;
      create(ctx, `${base}.service.ts`, 'service.ts');
      create(ctx, `${base}.service.spec.ts`, 'service.spec.ts');
      wireIntoLib(ctx.changes, ctx.names, 'service', ctx.lib);
    },
  },
  controller: {
    description: 'REST controller (list, get, create, update, delete)',
    deps: ['lib', 'contract', 'service'],
    marker: (n, ctx) => `${resourceSrc(ctx.changes, n, ctx.lib, ctxArea(ctx))}/${n.p.kebab}.controller.ts`,
    generate(ctx) {
      create(ctx, `${resourceSrc(ctx.changes, ctx.names, ctx.lib, ctxArea(ctx))}/${ctx.names.p.kebab}.controller.ts`, 'controller.ts');
      wireIntoLib(ctx.changes, ctx.names, 'controller', ctx.lib);
    },
  },
};

/**
 * A resource's module in an existing lib (packages/backend/<lib>/src/<plural>):
 * the lib gets the dependencies a generated lib has, exports the module,
 * and the app imports it from the lib.
 */
function addToLib(ctx: Ctx, lib: string) {
  const { changes, names } = ctx;
  const libJson = `${libPath(changes, lib)}/package.json`;
  if (!changes.exists(libJson)) {
    throw new Error(`${lib} isn't a backend lib: pick an existing one, or leave out --lib for a lib of its own.`);
  }
  create(ctx, `${resourceSrc(changes, names, lib)}/${names.p.kebab}.module.ts`, 'module.ts');
  const template = JSON.parse(renderBackend('package.json', names, ctx.id, ctxArea(ctx), undefined, ctx.permissions ?? true)) as Record<string, Record<string, string> | undefined>;
  for (const field of ['dependencies', 'devDependencies'] as const) {
    for (const [dep, version] of Object.entries(template[field] ?? {})) {
      ensureDependency(changes, libJson, dep, version, field);
    }
  }
  exportNestedModule(changes, names, lib);
  wireLib(changes, names, ctx.app, lib);
}

/** Every backend piece of a resource, in generation order. */
export const BACKEND_RESOURCE = ['contract', 'table', 'lib', 'service', 'controller'];
