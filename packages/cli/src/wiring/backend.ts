import { applyEdits, modify, parse } from 'jsonc-parser';
import type { Changes } from '../core/changes.ts';
import type { ResourceNames } from '../core/names.ts';
import type { SourceFile } from 'ts-morph';
import {
  appendToList,
  arrayProperty,
  decoratorObject,
  editSource,
  ensureArrayElement,
  ensureNamedImport,
  ensureSpread,
  insertImportLine,
  variableObject,
} from './ast.ts';
import { Node } from 'ts-morph';

import { appModule, appToRoot, backendApp, BACKEND_LIBS, backendLib, FRONTEND_LIBS, backendPackage, CONTRACTS_SRC, databaseLib, databasePackage, DEFAULT_APP, libPath, PLATFORM_AREA, areaRules, tableAreas } from '../core/workspace.ts';

export { CONTRACTS_SRC };
/** An area's schema.ts: its tables and relations, e.g. packages/backend/sales/database-sales/src/schema.ts. */
export const dbSchema = (area: string) => `${databaseLib(area)}/src/schema.ts`;
/** The API contracts package, shared by the backend and the frontend. */
export const CONTRACTS_PACKAGE = '@dafne/contracts';
export const CONTRACTS_INDEX = `${CONTRACTS_SRC}/index.ts`;

const JSON_FORMAT = { formattingOptions: { insertSpaces: true, tabSize: 2, eol: '\n' } };

/** Adds `{ "path": ref }` to a tsconfig's "references", unless it's there. */
export function ensureReference(changes: Changes, tsconfig: string, ref: string) {
  changes.update(tsconfig, (source) => {
    const refs = (parse(source) as { references?: { path: string }[] }).references ?? [];
    if (refs.some((r) => r.path.replace(/\/$/, '') === ref)) {
      return source;
    }
    return applyEdits(
      source,
      modify(source, ['references', refs.length], { path: ref }, { ...JSON_FORMAT, isArrayInsertion: true }),
    );
  });
}

/** Adds a dependency to a package.json (or a dev one), keeping them sorted, unless it's there. */
export function ensureDependency(
  changes: Changes,
  file: string,
  name: string,
  version: string,
  field: 'dependencies' | 'devDependencies' = 'dependencies',
) {
  changes.update(file, (source) => {
    const pkg = JSON.parse(source) as Record<string, Record<string, string> | undefined>;
    if (pkg[field]?.[name]) {
      return source;
    }
    pkg[field] = Object.fromEntries(
      Object.entries({ ...pkg[field], [name]: version }).sort(([a], [b]) => a.localeCompare(b)),
    );
    return JSON.stringify(pkg, null, 2) + '\n';
  });
}

/**
 * Registers a resource's module in a backend app: the dependency on its lib
 * (`lib`, default the resource's own), the TypeScript project references
 * (the app's tsconfig and tsconfig.build, and the root's, as `nx sync`
 * would write them) and the import in the app's root module. A new
 * package still needs `pnpm install` to be linked.
 */
export function wireLib(changes: Changes, { p }: ResourceNames, app = DEFAULT_APP, lib = p.kebab) {
  const name = backendPackage(lib);
  const libDeps = ensureAppLib(changes, app, libPath(changes, lib), name);

  const moduleClass = `${p.pascal}Module`;
  const modulePath = appModule(app);
  changes.update(modulePath, (source) =>
    editSource(modulePath, source, (file) => {
      ensureNamedImport(file, name, moduleClass);
      const options = () => decoratorObject(file, 'Module');
      ensureArrayElement(file, arrayProperty(file, options, 'imports'), moduleClass);
    }),
  );
  ensureAppDatabase(changes, app, libDeps);
}

type PackageJson = { name?: string; dependencies?: Record<string, string> };

/** The workspace's packages by name → folder (packages/*, packages/backend/*\/*, packages/frontend/*\/*). */
function workspacePackages(changes: Changes): Map<string, string> {
  const found = new Map<string, string>();
  const add = (dir: string) => {
    const json = changes.read(`${dir}/package.json`);
    const name = json ? (JSON.parse(json) as PackageJson).name : undefined;
    if (name) {
      found.set(name, dir);
    }
  };
  for (const name of changes.list('packages')) {
    add(`packages/${name}`);
  }
  for (const root of [BACKEND_LIBS, FRONTEND_LIBS]) {
    for (const area of changes.list(root)) {
      for (const name of changes.list(`${root}/${area}`)) {
        add(`${root}/${area}/${name}`);
      }
    }
  }
  return found;
}

const readPackage = (changes: Changes, dir: string): PackageJson => {
  const json = changes.read(`${dir}/package.json`);
  return json ? (JSON.parse(json) as PackageJson) : {};
};

/**
 * A lib in a backend app: the app depends on it (`name`, else the lib's own)
 * and on its dependencies, with the npm packages of the workspace packages
 * it depends on, all the way down (rspack bundles the `@dafne/*` sources,
 * but loads npm packages from the app's node_modules). Then the project
 * references `nx sync` would write: the app's (tsconfig, tsconfig.build)
 * and the root's. Returns the lib's own dependencies' names.
 */
export function ensureAppLib(changes: Changes, app: string, libDir: string, name?: string): string[] {
  const dir = backendApp(app);
  const pkg = `${dir}/package.json`;
  const own = readPackage(changes, libDir);
  ensureDependency(changes, pkg, name ?? own.name ?? backendPackage(libDir.split('/').pop()!), 'workspace:*');
  const deps = own.dependencies ?? {};
  for (const [dep, version] of Object.entries(deps)) {
    ensureDependency(changes, pkg, dep, version);
  }
  // The npm packages of its workspace dependencies, transitively.
  const packages = workspacePackages(changes);
  const seen = new Set<string>();
  const walk = (dependencies: Record<string, string>) => {
    for (const [dep, version] of Object.entries(dependencies)) {
      if (!version.startsWith('workspace:')) {
        ensureDependency(changes, pkg, dep, version);
        continue;
      }
      const depDir = packages.get(dep);
      if (depDir && !seen.has(dep)) {
        seen.add(dep);
        walk(readPackage(changes, depDir).dependencies ?? {});
      }
    }
  };
  walk(deps);
  for (const tsconfig of ['tsconfig.json', 'tsconfig.build.json']) {
    if (changes.exists(`${dir}/${tsconfig}`)) {
      ensureReference(changes, `${dir}/${tsconfig}`, `${appToRoot(app)}${libDir}`);
    }
  }
  ensureReference(changes, 'tsconfig.json', `./${libDir}`);
  return Object.keys(deps);
}

/** The generic database package (DatabaseModule), in platform/database. */
const DATABASE_PACKAGE = backendPackage('database');

/**
 * The app's Drizzle connection: a lib that reads a schema package
 * (database-core, database-sales…) needs `DatabaseModule.forRoot({ relations })`
 * in the app, once, with those relations (sales' include core's and auth's).
 * Added when the app has none; an app that has one keeps it.
 */
function ensureAppDatabase(changes: Changes, app: string, libDeps: string[]) {
  const area = tableAreas(changes).reverse().find((candidate) => libDeps.includes(databasePackage(candidate)));
  const modulePath = appModule(app);
  const source = changes.read(modulePath);
  if (!area || source === undefined) {
    return;
  }
  if (source.includes('DatabaseModule.forRoot')) {
    // Its relations must hold the lib's tables: its area's, or an area it uses (core's are in sales').
    const appArea = tableAreas(changes).find((candidate) => new RegExp(`from ['"]${databasePackage(candidate)}['"]`).test(source));
    if (appArea && appArea !== area && !(areaRules(changes).get(appArea) ?? []).includes(area)) {
      changes.warn(`${modulePath}: its database has the ${appArea} tables, not the ${area} ones the lib reads: put the ${area} libs in an app of their own (dafne g backend-app, then --app).`);
    }
    return;
  }
  changes.update(modulePath, (text) =>
    editSource(modulePath, text, (file) => {
      ensureNamedImport(file, DATABASE_PACKAGE, 'DatabaseModule');
      ensureNamedImport(file, databasePackage(area), 'relations');
      const options = () => decoratorObject(file, 'Module');
      ensureArrayElement(file, arrayProperty(file, options, 'imports'), 'DatabaseModule.forRoot({ relations })');
    }),
  );
  ensureAppLib(changes, app, backendLib('database', PLATFORM_AREA), DATABASE_PACKAGE);
  ensureAppLib(changes, app, databaseLib(area), databasePackage(area));
  changes.warn(`${modulePath}: DatabaseModule.forRoot({ relations }) added (the ${area} tables): the app needs DATABASE_URL.`);
}

/**
 * Adds a controller or service to the resource's @Module and (services) to
 * its lib's index. In another lib (`lib`), the module sits in src/<plural>.
 */
export function wireIntoLib(
  changes: Changes,
  { p }: ResourceNames,
  kind: 'controller' | 'service',
  lib = p.kebab,
) {
  const nested = lib !== p.kebab;
  const src = `${libPath(changes, lib)}/src`;
  const dir = nested ? `${src}/${p.kebab}` : src;
  const modulePath = `${dir}/${p.kebab}.module.ts`;
  const className = `${p.pascal}${kind === 'controller' ? 'Controller' : 'Service'}`;
  const fileImport = `./${p.kebab}.${kind}.js`;

  changes.update(modulePath, (source) =>
    editSource(modulePath, source, (file) => {
      ensureNamedImport(file, fileImport, className);
      const options = () => decoratorObject(file, 'Module');
      const lists = kind === 'controller' ? ['controllers'] : ['providers', 'exports'];
      for (const list of lists) {
        ensureArrayElement(file, arrayProperty(file, options, list), className);
      }
    }),
  );

  // The controller stays private to the lib, like in the existing ones.
  if (kind === 'service') {
    const specifier = nested ? `./${p.kebab}/${p.kebab}.service.js` : fileImport;
    changes.update(`${src}/index.ts`, (source) => ensureExportStar(source, specifier));
  }
}

/** Exports a module in src/<plural> of another lib from that lib's index. */
export function exportNestedModule(changes: Changes, { p }: ResourceNames, lib: string) {
  changes.update(`${libPath(changes, lib)}/src/index.ts`, (source) => ensureExportStar(source, `./${p.kebab}/${p.kebab}.module.js`));
}

/**
 * Exports a contract file (packages/contracts/src/<area>/<plural>.ts) from
 * its area's index, and that from the package's (with .ts, see its index).
 */
export function wireContract(changes: Changes, file: string) {
  const [area, name] = file.slice(CONTRACTS_SRC.length + 1).split('/');
  const index = `${CONTRACTS_SRC}/${area}/index.ts`;
  if (changes.exists(index)) {
    changes.update(index, (source) => ensureExportStar(source, `./${name}`));
  } else {
    changes.create(index, `export * from './${name}';\n`);
  }
  changes.update(CONTRACTS_INDEX, (source) => ensureExportStar(source, `./${area}/index.ts`));
}

/**
 * Adds the table file's tables and relations to its area's schema.ts. In
 * core, the relations go into `coreRelationParts`, which the scenarios'
 * schemas merge too.
 */
export function wireTable(changes: Changes, { s, p }: ResourceNames, area: string) {
  const DB_SCHEMA = dbSchema(area);
  const namespace = p.camel;
  const relations = `${s.camel}Relations`;
  const tables = `${s.camel}Tables`;
  changes.update(DB_SCHEMA, (source) =>
    editSource(DB_SCHEMA, source, (file) => {
      const module = `./tables/${p.kebab}.js`;
      if (!file.getImportDeclaration((d) => d.getModuleSpecifierValue() === module)) {
        insertImportLine(file, `* as ${namespace}`, module);
      }

      if (!file.getVariableDeclaration(tables)) {
        // After the last `const { xRelations, ...xTables } = x;`.
        const destructures = file
          .getVariableStatements()
          .filter((st) =>
            st.getDeclarations().some((d) => Node.isObjectBindingPattern(d.getNameNode())),
          );
        const last = destructures[destructures.length - 1];
        const line = `const { ${relations}, ...${tables} } = ${namespace};`;
        if (last) {
          file.insertText(last.getEnd(), `\n${line}`);
        } else {
          // The area's first table: after the imports.
          const imports = file.getImportDeclarations();
          if (!imports.length) {
            throw new Error(`No imports in ${DB_SCHEMA}: is it a schema.ts?`);
          }
          file.insertText(imports[imports.length - 1].getEnd(), `\n\n${line}`);
        }
      }

      ensureSpread(file, variableObject(file, 'schema'), tables);
      const parts = relationPartsArray(file, area);
      const merged = mergeRelationsCall(file);
      if (parts) {
        if (!parts.getElements().some((e) => e.getText() === relations)) {
          appendToList(file, parts, parts.getElements(), relations);
        }
      } else if (merged) {
        if (!merged.getArguments().some((a) => a.getText() === relations)) {
          appendToList(file, merged, merged.getArguments(), relations);
        }
      } else {
        ensureSpread(file, variableObject(file, 'relations'), relations);
      }
    }),
  );
}

/** The `<area>RelationParts` array (core's), if schema.ts has one. */
function relationPartsArray(file: SourceFile, area: string) {
  let init = file.getVariableDeclaration(`${area}RelationParts`)?.getInitializer();
  if (init && Node.isAsExpression(init)) {
    init = init.getExpression();
  }
  return init && Node.isArrayLiteralExpression(init) ? init : undefined;
}

/** The `mergeRelations(...)` call that builds `relations`, if schema.ts uses it. */
function mergeRelationsCall(file: SourceFile) {
  const init = file.getVariableDeclaration('relations')?.getInitializer();
  return init && Node.isCallExpression(init) && init.getExpression().getText() === 'mergeRelations'
    ? init
    : undefined;
}

/**
 * Switches an area's schema.ts from `{ ...defineRelations(schema), ...xRelations }`
 * to `mergeRelations(defineRelations(schema), xRelations)` (@dafne/backend-database),
 * so a part can add relations to another part's table.
 */
export function ensureMergedRelations(changes: Changes, area: string) {
  const DB_SCHEMA = dbSchema(area);
  changes.update(DB_SCHEMA, (source) =>
    editSource(DB_SCHEMA, source, (file) => {
      if (mergeRelationsCall(file) || relationPartsArray(file, area)) {
        return;
      }
      const object = variableObject(file, 'relations');
      const parts = object.getProperties().map((p) => {
        if (!Node.isSpreadAssignment(p)) {
          throw new Error(`${DB_SCHEMA}: "relations" has a property that isn't a spread (${p.getText()}); merge it by hand.`);
        }
        return p.getExpression().getText();
      });
      const indent = '  ';
      file.replaceText(
        [object.getStart(), object.getEnd()],
        `mergeRelations(\n${parts.map((p) => `${indent}${p},`).join('\n')}\n)`,
      );
      ensureNamedImport(file, '@dafne/backend-database', 'mergeRelations');
    }),
  );
}

/** Adds `export * from 'specifier';` after the other exports, unless present. */
export function ensureExportStar(source: string, specifier: string) {
  const line = `export * from '${specifier}';`;
  if (source.includes(`'${specifier}'`) || source.includes(`"${specifier}"`)) {
    return source;
  }
  const lines = source.replace(/\n*$/, '').split('\n');
  let at = lines.length;
  for (let i = lines.length - 1; i >= 0; i--) {
    if (lines[i].startsWith('export * from')) {
      at = i + 1;
      break;
    }
  }
  lines.splice(at, 0, line);
  return `${lines.join('\n')}\n`;
}
