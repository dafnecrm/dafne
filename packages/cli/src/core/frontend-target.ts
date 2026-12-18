import type { Changes } from './changes.ts';
import { casings, words, type ResourceNames } from './names.ts';
import { DEFAULT_AREA, DEFAULT_FRONTEND_APP, FRONTEND_LIBS, frontendApp, frontendApps, frontendAreaOf, frontendAreas, frontendLib, frontendPackage, type WorkspaceFiles } from './workspace.ts';

/*
 * Where a resource's frontend lives. In the app: everything under
 * apps/<area>/<app> (lib/<plural>.ts, the route folder). In a lib (as
 * packages/frontend/sales/sales-orders): data, actions and components in
 * packages/frontend/<area>/<lib>/src (or src/<plural> when the lib isn't named
 * after the resource), its texts in the lib's own catalogs; the route
 * pages and lib/<lib>.ts (the app's configuration of the lib: its tables
 * and hidden fields) stay in the app.
 */

export interface AppTarget {
  kind: 'app';
  app: string;
}

export interface LibTarget {
  kind: 'lib';
  /** The app whose route pages show the resource. */
  app: string;
  /** The lib's folder name: packages/frontend/<area>/<lib>. */
  lib: string;
  /** Its area: where it is, else where a new one goes. */
  area: string;
  /** Its folder: packages/frontend/<area>/<lib>. */
  root: string;
  /** The resource's sources: packages/frontend/<area>/<lib>/src, or …/src/<plural>. */
  dir: string;
  /** What the app imports: @dafne/frontend-<lib>, or …/<plural>. */
  pkg: string;
  /** The resource's sub-path in the lib's exports: "" or "<plural>/". */
  sub: string;
}

export type FrontendTarget = AppTarget | LibTarget;

export const appTarget = (app = DEFAULT_FRONTEND_APP): AppTarget => ({ kind: 'app', app });

/**
 * A resource in packages/frontend/<area>/<lib>: in src when the lib is
 * named after it, else in src/<plural>. The lib's own area when it exists,
 * else `area`.
 */
export function libTarget(
  files: WorkspaceFiles,
  names: ResourceNames,
  lib: string,
  { app = DEFAULT_FRONTEND_APP, nested = lib !== names.p.kebab, area = DEFAULT_AREA }: { app?: string; nested?: boolean; area?: string } = {},
): LibTarget {
  const kebab = names.p.kebab;
  const own = frontendAreaOf(files, lib) ?? area;
  const root = frontendLib(lib, own);
  return {
    kind: 'lib',
    app,
    lib,
    area: own,
    root,
    dir: nested ? `${root}/src/${kebab}` : `${root}/src`,
    pkg: nested ? `${frontendPackage(lib)}/${kebab}` : frontendPackage(lib),
    sub: nested ? `${kebab}/` : '',
  };
}

/** An app name stands for the app target. */
export const toTarget = (target: FrontendTarget | string): FrontendTarget =>
  typeof target === 'string' ? appTarget(target) : target;

/** A lib name as packages/frontend/<area> wants it: kebab-case, starting with a letter. */
export function libName(input: string): string {
  const parts = words(input);
  if (!parts.length || !/^[a-z]/.test(parts[0])) {
    throw new Error(`"${input}" must start with a letter.`);
  }
  return casings(parts).kebab;
}

/** The libs in packages/frontend/<area> (folders with a package.json), by name. */
export function frontendLibs(files: WorkspaceFiles): string[] {
  return frontendAreas(files)
    .flatMap((area) => files.list(`${FRONTEND_LIBS}/${area}`).filter((name) => files.exists(`${frontendLib(name, area)}/package.json`)))
    .sort();
}

/**
 * Where a resource's frontend already is: a lib when one has
 * <plural>-table.ts with define<Plural>Table (in src or src/<plural>), the
 * app when it has lib/<plural>.ts, else undefined. The libs first: the
 * app's lib/<lib>.ts configures a lib, as lib/customers.ts
 * @dafne/frontend-customers.
 */
export function findFrontendTarget(changes: Changes, names: ResourceNames, app = DEFAULT_FRONTEND_APP): FrontendTarget | undefined {
  for (const lib of frontendLibs(changes)) {
    for (const nested of [false, true]) {
      const target = libTarget(changes, names, lib, { app, nested });
      const source = changes.read(`${target.dir}/${names.p.kebab}-table.ts`);
      if (source && new RegExp(`\\bfunction define${names.p.pascal}Table\\b`).test(source)) {
        return target;
      }
    }
  }
  if (changes.exists(`${frontendApp(app)}/lib/${names.p.kebab}.ts`)) {
    return appTarget(app);
  }
  return undefined;
}

/** The folder of a resource's pages, e.g. apps/sales/web/app/[locale]/(app)/invoices: in the app either way. */
export const routeDir = ({ p }: ResourceNames, target: FrontendTarget | string) =>
  `${frontendApp(toTarget(target).app)}/app/[locale]/(app)/${p.kebab}`;

/** The frontend apps that have a resource's pages (its route folder, app/[locale]/(app)/<plural>). */
export const pagesApps = (files: WorkspaceFiles, names: ResourceNames) =>
  frontendApps(files).filter((app) => files.list(routeDir(names, app)).length > 0);

/** Where the components go: the route folder, or the lib's components/. */
export function componentsDir(names: ResourceNames, target: FrontendTarget | string) {
  const t = toTarget(target);
  return t.kind === 'app' ? routeDir(names, t) : `${t.dir}/components`;
}

/**
 * The data module: `lib` the backend reads (lib/<plural>.ts, or the lib's
 * server.ts), `table` the table config (lib/<plural>-table.ts, or the lib's
 * <plural>-table.ts). A lib also has `types` and `appConfig`, the app's
 * configuration of the lib (lib/<lib>.ts: the resource's table and hidden
 * fields, next to the lib's other resources').
 */
export function dataFiles(names: ResourceNames, target: FrontendTarget | string): { lib: string; table: string; types?: string; appConfig?: string } {
  const t = toTarget(target);
  const { p } = names;
  const appLib = `${frontendApp(t.app)}/lib`;
  if (t.kind === 'app') {
    return { lib: `${appLib}/${p.kebab}.ts`, table: `${appLib}/${p.kebab}-table.ts` };
  }
  return {
    lib: `${t.dir}/server.ts`,
    table: `${t.dir}/${p.kebab}-table.ts`,
    types: `${t.dir}/types.ts`,
    appConfig: appConfigFile(t),
  };
}

/** The app's configuration of a lib (its tables, its hidden fields): apps/<area>/<app>/lib/<lib>.ts. */
export const appConfigFile = (target: Pick<LibTarget, 'app' | 'lib'>) => `${frontendApp(target.app)}/lib/${target.lib}.ts`;

/** Server actions and the delete confirmation. */
export function actionFiles(names: ResourceNames, target: FrontendTarget | string) {
  const t = toTarget(target);
  return {
    actions: `${t.kind === 'app' ? routeDir(names, t) : t.dir}/actions.ts`,
    dialogs: `${componentsDir(names, t)}/${names.s.kebab}-dialogs.tsx`,
  };
}

export function formFiles(names: ResourceNames, target: FrontendTarget | string) {
  const t = toTarget(target);
  return {
    schema: `${t.kind === 'app' ? routeDir(names, t) : t.dir}/schema.ts`,
    form: `${componentsDir(names, t)}/${names.s.kebab}-form.tsx`,
  };
}

export const listFiles = (names: ResourceNames, target: FrontendTarget | string) => ({
  page: `${routeDir(names, target)}/page.tsx`,
  columns: `${componentsDir(names, target)}/${names.p.kebab}-table.tsx`,
});

export const detailFiles = (names: ResourceNames, target: FrontendTarget | string) => ({
  component: `${componentsDir(names, target)}/${names.s.kebab}-detail.tsx`,
  page: `${routeDir(names, target)}/[id]/page.tsx`,
});

/** A lib's catalogs: packages/frontend/<area>/<lib>/src[/<plural>]/messages. */
export const libMessagesDir = (target: LibTarget) => `${target.dir}/messages`;

/**
 * How the generated code refers to the resource's modules, as the sync
 * writes it: the enum labels' module seen from the components, the form
 * schema's, the detail links' base (a template-literal part), and the type
 * of the message keys in plain-data modules.
 */
export interface PageRefs {
  /** The layout: app or lib. */
  kind: FrontendTarget['kind'];
  /** The table config module, from the list, detail and form components. */
  table: string;
  /** The form schema module, from the components (the form, the list, the detail). */
  schema: string;
  /**
   * The form schema module from the table config, which reads the
   * `status` labels there (STATUS_OPTIONS, with the status's icons and the
   * like). Null when the table config declares <S>_STATUS_OPTIONS itself,
   * as before: the pages keep reading those.
   */
  schemaFromTable: string | null;
  /** The list's path in a link: "/invoices", or "${path}" (the components' prop). */
  link: string;
  /** The message-key type and its module (from the table and schema modules). */
  messageKey: { name: string; module: string };
}

export function pageRefs(names: ResourceNames, target: FrontendTarget | string = DEFAULT_FRONTEND_APP): PageRefs {
  const t = toTarget(target);
  const { p } = names;
  if (t.kind === 'app') {
    return {
      kind: 'app',
      table: `@/lib/${p.kebab}-table`,
      schema: './schema',
      schemaFromTable: `@/app/[locale]/(app)/${p.kebab}/schema`,
      link: `/${p.kebab}`,
      messageKey: { name: 'MessageKey', module: '@dafne/frontend-ui/lib/message-key' },
    };
  }
  return {
    kind: 'lib',
    table: `../${p.kebab}-table.ts`,
    schema: '../schema.ts',
    schemaFromTable: './schema.ts',
    link: '${path}',
    messageKey: { name: `${p.pascal}MessageKey`, module: './messages/index.ts' },
  };
}
