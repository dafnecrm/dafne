import { BOUNDARIES, parseAreas } from './areas.ts';

/* The layout of a Dafne workspace, relative to its root (the Nx workspace root). */

/** The apps' folder: apps/<app>, or apps/<area>/<app> (appDir). */
export const APPS = 'apps';
/** The default backend app: the one the CLI wires new libs into. */
export const DEFAULT_APP = 'sales-api';
export const BACKEND = backendApp(DEFAULT_APP);
/** The default frontend app: the one frontend pages and libs go into. */
export const DEFAULT_FRONTEND_APP = 'sales-web';
/** The contracts' sources: common.ts and messages/, then a folder per area (<area>/<plural>.ts). */
export const CONTRACTS_SRC = 'packages/contracts/src';
/**
 * The backend's libs, by area (packages/backend/<area>/<lib>): one workspace
 * package each, `@dafne/backend-<lib>`. The areas: platform, auth, core,
 * sales, tasks, notifications (tools/boundaries.mjs).
 */
export const BACKEND_LIBS = 'packages/backend';
/** The area of a new backend lib unless told otherwise: the default app's scenario. */
export const DEFAULT_AREA = 'sales';
/** The area of the libs every app shares (crud, fsm, changelog…). */
export const PLATFORM_AREA = 'platform';
/**
 * The frontend's libs, by area as the backend's
 * (packages/frontend/<area>/<lib>): one workspace package each,
 * `@dafne/frontend-<lib>`.
 */
export const FRONTEND_LIBS = 'packages/frontend';

/**
 * An app's folder, by area as the libs: apps/<area>/<rest of the name>,
 * the area being the name's first word (sales-api → apps/sales/api,
 * sales-web → apps/sales/web); a one-word name stays at the top
 * (site → apps/site; auth-api → apps/auth/api).
 */
export function appDir(app: string) {
  const dash = app.indexOf('-');
  return dash < 0 ? `${APPS}/${app}` : `${APPS}/${app.slice(0, dash)}/${app.slice(dash + 1)}`;
}
/** The way from an app's folder back to the workspace root, e.g. ../../../ for apps/sales/api. */
export const appToRoot = (app: string) => '../'.repeat(appDir(app).split('/').length);

/** A backend app's folder, e.g. apps/sales/api. */
export function backendApp(app: string) {
  return appDir(app);
}
/** A backend app's root module, e.g. apps/sales/api/src/sales-api.module.ts. */
export function appModule(app: string) {
  return `${backendApp(app)}/src/${app}.module.ts`;
}
/** A backend app's package name, e.g. @dafne/sales-api. */
export const appPackage = (app: string) => `@dafne/${app}`;

/** A frontend (Next) app's folder, e.g. apps/sales/web. */
export const frontendApp = (app: string) => appDir(app);

/** A backend lib's folder in an area, e.g. packages/backend/core/customers. */
export const backendLib = (lib: string, area: string) => `${BACKEND_LIBS}/${area}/${lib}`;

/** What the lookups below read: Changes, or anything with its exists and list. */
export interface WorkspaceFiles {
  exists(path: string): boolean;
  read(path: string): string | undefined;
  list(dir: string): string[];
}

/**
 * The workspace's apps, named after their folder (appDir): apps/<app>, or
 * apps/<area>/<rest> (<area>-<rest>), with a package.json.
 */
export const workspaceApps = (files: WorkspaceFiles) =>
  files.list(APPS).flatMap((dir) =>
    files.exists(`${APPS}/${dir}/package.json`)
      ? [dir]
      : files
          .list(`${APPS}/${dir}`)
          .filter((sub) => files.exists(`${APPS}/${dir}/${sub}/package.json`))
          .map((sub) => `${dir}-${sub}`),
  );
const apps = workspaceApps;

/** The backend (Nest) apps a lib can be wired into: those with a root module, <appDir>/src/<app>.module.ts. */
export const backendApps = (files: WorkspaceFiles) => apps(files).filter((app) => files.exists(appModule(app)));

/** The frontend (Next) apps a lib can be wired into: those with a next.config.ts. */
export const frontendApps = (files: WorkspaceFiles) => apps(files).filter((app) => files.exists(`${frontendApp(app)}/next.config.ts`));

/** The areas of tools/boundaries.mjs, each with the areas it may use (in order). */
export const areaRules = (files: WorkspaceFiles) => parseAreas(files.read(BOUNDARIES));

/** The areas a backend lib may go into (tools/boundaries.mjs), in order. */
export const knownAreas = (files: WorkspaceFiles) => [...areaRules(files).keys()];

/** The backend's areas (folders of packages/backend). */
export const backendAreas = (files: WorkspaceFiles) =>
  files.list(BACKEND_LIBS).filter((area) => files.list(`${BACKEND_LIBS}/${area}`).length > 0 && !area.startsWith('.'));

/** The area of an existing backend lib, if there is one. */
export function areaOf(files: WorkspaceFiles, lib: string): string | undefined {
  return backendAreas(files).find((area) => files.exists(`${backendLib(lib, area)}/package.json`));
}

/**
 * A backend lib's folder: where it is, else where a new one goes (`area`,
 * default DEFAULT_AREA).
 */
export const libPath = (files: WorkspaceFiles, lib: string, area = DEFAULT_AREA) =>
  backendLib(lib, areaOf(files, lib) ?? area);

/** An area's schema package, e.g. packages/backend/sales/database-sales. */
export const databaseLib = (area: string) => backendLib(`database-${area}`, area);
/** Its package name, e.g. @dafne/backend-database-sales. */
export const databasePackage = (area: string) => `@dafne/backend-database-${area}`;
/** Its tables' folder. */
export const tablesDir = (area: string) => `${databaseLib(area)}/src/tables`;
/** The `pgSchema` its tables are declared with (src/tables/<area>.ts), e.g. salesSchema. */
export const schemaVariable = (area: string) => `${area}Schema`;

/**
 * The areas whose schema package holds resources' tables (database-<area>
 * with src/schema.ts and src/tables/: core, sales…), in the order of
 * tools/boundaries.mjs.
 */
export const tableAreas = (files: WorkspaceFiles) =>
  knownAreas(files).filter((area) => files.exists(`${databaseLib(area)}/src/schema.ts`) && files.list(tablesDir(area)).length > 0);

/** Every table file, with its area. */
export const tableFiles = (files: WorkspaceFiles) =>
  tableAreas(files).flatMap((area) =>
    files
      .list(tablesDir(area))
      .filter((name) => name.endsWith('.ts') && name !== `${area}.ts`)
      .map((name) => ({ area, path: `${tablesDir(area)}/${name}` })),
  );

/** The area of a resource's table file (`<plural>.ts`), if it has one. */
export const tableAreaOf = (files: WorkspaceFiles, plural: string) =>
  tableAreas(files).find((area) => files.exists(`${tablesDir(area)}/${plural}.ts`));
/**
 * The area of a resource's backend (`plural`, kebab-case): its table's,
 * else its own lib's, if it has one. Where its frontend lib goes too.
 */
export const resourceArea = (files: WorkspaceFiles, plural: string) => tableAreaOf(files, plural) ?? areaOf(files, plural);

/**
 * The packages that own a schema of the database (`"dafne": { "schema" }`
 * in their package.json, as @dafne/backend-migrator finds them), sorted by
 * package name.
 */
export function schemaPackages(files: WorkspaceFiles): { name: string; schema: string; dir: string }[] {
  return backendAreas(files)
    .flatMap((area) => files.list(`${BACKEND_LIBS}/${area}`).map((lib) => backendLib(lib, area)))
    .flatMap((dir) => {
      const source = files.read(`${dir}/package.json`);
      if (source === undefined) {
        return [];
      }
      const pkg = JSON.parse(source) as { name?: string; dafne?: { schema?: string } };
      return pkg.name && pkg.dafne?.schema ? [{ name: pkg.name, schema: pkg.dafne.schema, dir }] : [];
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** An area's contracts, e.g. packages/contracts/src/sales (exported from its index.ts). */
export const contractsDir = (area: string) => `${CONTRACTS_SRC}/${area}`;
/** The area of a resource's contract (`<plural>.ts`), if it has one. */
export const contractAreaOf = (files: WorkspaceFiles, plural: string) =>
  knownAreas(files).find((area) => files.exists(`${contractsDir(area)}/${plural}.ts`));

/**
 * A frontend lib's area as given (`--area`): one of tools/boundaries.mjs,
 * else an error.
 */
export function checkArea(files: WorkspaceFiles, area: string): string {
  const areas = knownAreas(files);
  if (!areas.includes(area)) {
    throw new Error(`Unknown area "${area}": one of ${areas.join(', ')} (tools/boundaries.mjs; dafne g backend-area adds one).`);
  }
  return area;
}

/** A backend lib's package name, e.g. @dafne/backend-customers. */
export const backendPackage = (lib: string) => `@dafne/backend-${lib}`;

/** A frontend lib's folder in an area, e.g. packages/frontend/auth/users. */
export const frontendLib = (lib: string, area: string) => `${FRONTEND_LIBS}/${area}/${lib}`;

/** The frontend's areas (folders of packages/frontend). */
export const frontendAreas = (files: WorkspaceFiles) =>
  files.list(FRONTEND_LIBS).filter((area) => files.list(`${FRONTEND_LIBS}/${area}`).length > 0 && !area.startsWith('.'));

/** The area of an existing frontend lib, if there is one. */
export function frontendAreaOf(files: WorkspaceFiles, lib: string): string | undefined {
  return frontendAreas(files).find((area) => files.exists(`${frontendLib(lib, area)}/package.json`));
}

/**
 * A frontend lib's folder: where it is, else where a new one goes (`area`,
 * default DEFAULT_AREA).
 */
export const frontendLibPath = (files: WorkspaceFiles, lib: string, area = DEFAULT_AREA) =>
  frontendLib(lib, frontendAreaOf(files, lib) ?? area);
/** A frontend lib's package name, e.g. @dafne/frontend-auth. */
export const frontendPackage = (lib: string) => `@dafne/frontend-${lib}`;

/** The ports a backend app may take: 3xxx. */
export const BACKEND_PORTS = { from: 3000, to: 3999 };
/** The ports a frontend app may take: 4xxx. */
export const FRONTEND_PORTS = { from: 4000, to: 4999 };

/** The `PORT=` of a .env file, if any. */
const envPort = (source: string | undefined) => /^\s*(?:export\s+)?PORT\s*=\s*["']?(\d+)/m.exec(source ?? '')?.[1];

/**
 * The ports the workspace claims: each app's "dafne.dev.port", `--port N`
 * of its scripts, `PORT` of its .env and .env.example and the default of
 * its src/main.ts (`PORT ?? N`), and the host ports of compose.yaml
 * (`${DAFNE_X_PORT:-N}` or `"N:…"`).
 */
export function usedPorts(files: WorkspaceFiles): Set<number> {
  const ports = new Set<number>();
  const add = (port: string | number | undefined) => {
    if (port !== undefined && Number.isInteger(Number(port))) {
      ports.add(Number(port));
    }
  };
  for (const app of workspaceApps(files)) {
    const dir = appDir(app);
    const pkg = files.read(`${dir}/package.json`);
    if (pkg) {
      const json = JSON.parse(pkg) as { dafne?: { dev?: { port?: number } }; scripts?: Record<string, string> };
      add(json.dafne?.dev?.port);
      for (const script of Object.values(json.scripts ?? {})) {
        add(/--port[ =](\d+)/.exec(script)?.[1]);
      }
    }
    add(envPort(files.read(`${dir}/.env`)));
    add(envPort(files.read(`${dir}/.env.example`)));
    add(/\bPORT\s*\?\?\s*(\d+)/.exec(files.read(`${dir}/src/main.ts`) ?? '')?.[1]);
  }
  const compose = files.read('compose.yaml') ?? '';
  for (const match of compose.matchAll(/_PORT:-(\d+)\}/g)) {
    add(match[1]);
  }
  for (const match of compose.matchAll(/^\s*-\s*["']?(?:[\d.]+:|\[[^\]]*\]:)?(\d+):\d+/gm)) {
    add(match[1]);
  }
  return ports;
}

/** The first port of `range` no app or service of the workspace claims. */
export function nextFreePort(files: WorkspaceFiles, range = BACKEND_PORTS): number {
  const used = usedPorts(files);
  for (let port = range.from; port <= range.to; port++) {
    if (!used.has(port)) {
      return port;
    }
  }
  throw new Error(`No free port between ${range.from} and ${range.to}: pass --port.`);
}
