import { applyEdits, modify, parse } from 'jsonc-parser';
import { Node, SyntaxKind, type ObjectLiteralExpression } from 'ts-morph';
import type { Changes } from '../core/changes.ts';
import { appConfigFile, libMessagesDir, type FrontendTarget, type LibTarget } from '../core/frontend-target.ts';
import { casings, resourceNames, words, type ResourceNames } from '../core/names.ts';
import { render } from '../core/templates.ts';
import { frontendApp, frontendAreaOf, frontendLib, frontendLibPath, frontendPackage, PLATFORM_AREA } from '../core/workspace.ts';
import {
  appendToList,
  arrayProperty,
  editSource,
  ensureArrayElement,
  ensureNamedImport,
  insertArrayElement,
  insertImportLine,
  quoteOf,
  variableObject,
} from './ast.ts';
import { ensureDependency, ensureReference } from './backend.ts';
import { ensureFrontendMessages } from './messages.ts';

export const nextConfig = (app: string) => `${frontendApp(app)}/next.config.ts`;
export const frontendTsconfig = (app: string) => `${frontendApp(app)}/tsconfig.json`;
export const navigation = (app: string) => `${frontendApp(app)}/lib/navigation.ts`;

const JSON_FORMAT = { formattingOptions: { insertSpaces: true, tabSize: 2, eol: '\n' } };

/**
 * Registers a frontend lib in apps/<area>/<app>: its dependency, Next's
 * `transpilePackages` (it ships sources), `nx.sync.ignoredDependencies` in
 * the app's tsconfig (Next compiles the sources, no project references) and
 * the root's project reference, as `nx sync` would write it. The new
 * package still needs `pnpm install` to be linked.
 */
export function wireFrontendLib(changes: Changes, lib: string, app: string) {
  const name = frontendPackage(lib);
  ensureDependency(changes, `${frontendApp(app)}/package.json`, name, 'workspace:*');

  const config = nextConfig(app);
  changes.update(config, (source) =>
    editSource(config, source, (file) => {
      const q = quoteOf(file);
      const object = () => variableObject(file, 'nextConfig');
      ensureArrayElement(file, arrayProperty(file, object, 'transpilePackages'), `${q}${name}${q}`);
    }),
  );

  changes.update(frontendTsconfig(app), (source) => ensureIgnoredDependency(source, name));
  ensureReference(changes, 'tsconfig.json', `./${frontendLibPath(changes, lib)}`);
}

/**
 * Registers an existing frontend lib in apps/<area>/<app> (`wireFrontendLib`), with
 * its texts in the app's next-intl messages (`libMessageCatalogs`), the
 * tables the app's pages import (`wireLibTableConfigs`), and the
 * same for the frontend libs it depends on, all the way down: Next compiles
 * their sources too. Returns the packages wired. Idempotent.
 */
export function wireExistingFrontendLib(changes: Changes, lib: string, app: string): string[] {
  const wired: string[] = [];
  const visit = (name: string) => {
    const pkg = frontendPackage(name);
    const area = frontendAreaOf(changes, name);
    if (wired.includes(pkg) || !area) {
      return;
    }
    wired.push(pkg);
    wireFrontendLib(changes, name, app);
    for (const catalog of libMessageCatalogs(changes, name)) {
      wireMessages(changes, app, catalog);
    }
    // The tables (and hidden fields) its pages in the app import.
    wireLibTableConfigs(changes, name, app);
    const json = JSON.parse(changes.read(`${frontendLib(name, area)}/package.json`) ?? '{}') as { dependencies?: Record<string, string> };
    for (const dep of Object.keys(json.dependencies ?? {})) {
      if (dep.startsWith(frontendPackage(''))) {
        visit(dep.slice(frontendPackage('').length));
      }
    }
  };
  visit(lib);
  return wired;
}

/**
 * The texts a frontend lib ships: each `src/…/messages/index.ts` with
 * `export const <NAME>_MESSAGES` (and its `<Name>Messages` type), imported
 * through the package's export whose file sits next to that messages
 * folder (`.` for src/index.ts, `./chat` for src/chat/index.ts…), merged
 * under `<name>` (USER_GROUPS_MESSAGES: userGroups). Warns about a catalog
 * no export reaches.
 */
export function libMessageCatalogs(changes: Changes, lib: string): LibMessages[] {
  const { root, pkg, specifier } = libExports(changes, lib);
  const catalogs: LibMessages[] = [];
  const scan = (dir: string) => {
    for (const name of changes.list(dir)) {
      const path = `${dir}/${name}`;
      if (name === 'node_modules' || changes.exists(path)) {
        continue;
      }
      if (name === 'messages' && changes.exists(`${path}/index.ts`)) {
        const source = changes.read(`${path}/index.ts`)!;
        for (const [, prefix] of source.matchAll(/export const ([A-Z0-9_]+)_MESSAGES\b/g)) {
          const c = casings(prefix.toLowerCase().split('_'));
          const type = `${c.pascal}Messages`;
          const from = specifier(dir);
          if (!from || !new RegExp(`\\b${type}\\b`).test(source)) {
            changes.warn(`${path}/index.ts: ${prefix}_MESSAGES (${type}) isn't reachable from an export of ${pkg}: merge it into the app's messages by hand.`);
            continue;
          }
          catalogs.push({ ns: c.camel, value: `${prefix}_MESSAGES`, type, pkg: from });
        }
        continue;
      }
      scan(path);
    }
  };
  scan(`${root}/src`);
  return catalogs;
}

const posixDir = (path: string) => path.slice(0, path.lastIndexOf('/'));

/**
 * A frontend lib's folder, package, and the import specifier of a folder of
 * its sources: the package export whose file sits in it (`.` for
 * src/index.ts, `./uoms` for src/uoms/index.ts), if one does.
 */
function libExports(changes: Changes, lib: string) {
  const root = frontendLibPath(changes, lib);
  const pkg = frontendPackage(lib);
  const exports = (JSON.parse(changes.read(`${root}/package.json`) ?? '{}') as { exports?: Record<string, unknown> }).exports ?? {};
  const entries = Object.entries(exports).flatMap(([key, file]) =>
    typeof file === 'string' && !key.includes('*') ? [{ key, dir: posixDir(`${root}/${file.replace(/^\.\//, '')}`) }] : [],
  );
  const specifier = (dir: string) => {
    const entry = entries.find((e) => e.dir === dir);
    return entry && (entry.key === '.' ? pkg : `${pkg}/${entry.key.replace(/^\.\//, '')}`);
  };
  return { root, pkg, specifier };
}

/** The files of a folder and its subfolders (node_modules left out). */
function filesIn(changes: Changes, dir: string): string[] {
  return changes.list(dir).flatMap((name) => {
    const path = `${dir}/${name}`;
    if (changes.exists(path)) {
      return [path];
    }
    return name === 'node_modules' ? [] : filesIn(changes, path);
  });
}

/**
 * The app's tables of a lib's lists: for each `<plural>-table.ts` of the
 * lib with `define<Plural>Table`, `<plural>Table` in the app's
 * lib/<lib>.ts (`wireAppTable`) when the app's pages import it from
 * `@/lib/<lib>` and it is missing, with `<plural>HiddenFields` when they
 * import that too; `path` is the route of the shortest of those pages
 * (route groups and dynamic segments left out). Returns the tables added.
 */
export function wireLibTableConfigs(changes: Changes, lib: string, app: string): string[] {
  const { root, specifier } = libExports(changes, lib);
  const target = { app, lib };
  const config = appConfigFile(target);
  const module = new RegExp(`from ["']@/lib/${lib}["']`);
  const pages = filesIn(changes, `${frontendApp(app)}/app`).filter((path) => /\.tsx?$/.test(path) && module.test(changes.read(path) ?? ''));
  const added: string[] = [];
  for (const path of filesIn(changes, `${root}/src`)) {
    const table = /\/([a-z0-9-]+)-table\.ts$/.exec(path)?.[1];
    const p = table ? casings(words(table)) : undefined;
    if (!table || !p || !new RegExp(`export function define${p.pascal}Table\\b`).test(changes.read(path) ?? '')) {
      continue;
    }
    // The plural as the lib has it (pluralize may not give it back).
    const names = { ...resourceNames(table), p };
    const importers = pages.filter((page) => new RegExp(`\\b${p.camel}Table\\b`).test(changes.read(page) ?? ''));
    if (!importers.length || new RegExp(`\\bconst ${p.camel}Table\\b`).test(changes.read(config) ?? '')) {
      continue;
    }
    const from = specifier(posixDir(path));
    if (!from) {
      changes.warn(`${path}: define${p.pascal}Table isn't reachable from an export of the lib: add ${p.camel}Table to ${config} by hand.`);
      continue;
    }
    const routes = importers.map((page) =>
      posixDir(page.slice(`${frontendApp(app)}/app`.length))
        .split('/')
        .filter((segment) => segment && !/^[[(]/.test(segment))
        .join('/'),
    );
    const route = `/${routes.sort((a, b) => a.split('/').length - b.split('/').length || a.length - b.length)[0]}`;
    const hidden = importers.some((page) => new RegExp(`\\b${p.camel}HiddenFields\\b`).test(changes.read(page) ?? ''));
    wireAppTable(changes, names, target, { from, route, hidden });
    added.push(`${p.camel}Table`);
  }
  return added;
}

/** Adds `name` to `nx.sync.ignoredDependencies` of a tsconfig, unless it's there. */
function ensureIgnoredDependency(source: string, name: string) {
  const path = ['nx', 'sync', 'ignoredDependencies'];
  const current = (parse(source) as { nx?: { sync?: { ignoredDependencies?: string[] } } }).nx?.sync
    ?.ignoredDependencies;
  if (current?.includes(name)) {
    return source;
  }
  const edits = current
    ? modify(source, [...path, current.length], name, { ...JSON_FORMAT, isArrayInsertion: true })
    : modify(source, path, [name], JSON_FORMAT);
  return applyEdits(source, edits);
}

export interface NavEntry {
  /** The link's text, e.g. "Invoices"; its key in the `nav` messages is "invoices". */
  title: string;
  href: string;
  /** A lucide-react icon, e.g. "FileIcon". */
  icon: string;
  /** Sidebar section, e.g. "CRM" (key "crm"); created (before Admin/Account) if missing. */
  section: string;
  /** Marks a new section as admin-only. */
  adminOnly?: boolean;
}

function stringProperty(object: ObjectLiteralExpression, name: string) {
  const prop = object.getProperty(name);
  if (!prop || !Node.isPropertyAssignment(prop)) {
    return undefined;
  }
  const init = prop.getInitializer();
  return init && Node.isStringLiteral(init) ? init.getLiteralValue() : undefined;
}

/** The key of a nav title in the `nav` messages: "Audit log" → "auditLog". */
export const navKey = (title: string) => casings(words(title)).camel;

/**
 * Adds a sidebar link to apps/<area>/<app>/lib/navigation.ts, unless one with the
 * same href exists. Titles there are keys of the `nav` messages, whose
 * texts are added to the app's messages if missing.
 */
export function wireNav(changes: Changes, app: string, entry: NavEntry) {
  const titleKey = navKey(entry.title);
  const sectionKey = navKey(entry.section);
  ensureFrontendMessages(
    changes,
    new Map([
      [`nav.${titleKey}`, entry.title],
      [`nav.${sectionKey}`, entry.section],
    ]),
    app,
  );
  const path = navigation(app);
  changes.update(path, (source) =>
    editSource(path, source, (file) => {
      const sectionsArray = () =>
        file
          .getVariableDeclarationOrThrow('NAV_SECTIONS')
          .getInitializerIfKindOrThrow(SyntaxKind.ArrayLiteralExpression);
      const sections = () =>
        sectionsArray()
          .getElements()
          .filter((e): e is ObjectLiteralExpression => Node.isObjectLiteralExpression(e));

      const linked = sections().some((section) =>
        section
          .getDescendantsOfKind(SyntaxKind.ObjectLiteralExpression)
          .some((item) => stringProperty(item, 'url') === entry.href && item !== section),
      );
      if (linked) {
        return;
      }

      ensureNamedImport(file, 'lucide-react', entry.icon);
      const item = `{ label: ${JSON.stringify(titleKey)}, url: ${JSON.stringify(entry.href)}, icon: ${entry.icon} }`;

      const section = sections().find((s) => stringProperty(s, 'label') === sectionKey);
      if (section) {
        const items = section
          .getPropertyOrThrow('children')
          .asKindOrThrow(SyntaxKind.PropertyAssignment)
          .getInitializerIfKindOrThrow(SyntaxKind.ArrayLiteralExpression);
        ensureArrayElement(file, items, item);
        return;
      }

      const lines = [
        `label: ${JSON.stringify(sectionKey)}`,
        `url: ${JSON.stringify(entry.href)}`,
        ...(entry.adminOnly ? ['adminOnly: true'] : []),
        `children: [${item}]`,
      ];
      const list = sections();
      const before = list.findIndex((s) => ['admin', 'account'].includes(stringProperty(s, 'label') ?? ''));
      const index = before === -1 ? sectionsArray().getElements().length : before;
      // Prettier (the frontend's formatter) lays it out afterwards.
      insertArrayElement(file, sectionsArray(), index, `{ ${lines.join(', ')} }`);
    }),
  );
}

/** The files of an empty frontend lib (templates/frontend-lib). */
const LIB_FILES = ['package.json', 'tsconfig.json', 'vitest.config.ts', 'eslint.config.mjs', 'src/index.ts', 'src/form-hook.ts'];

/** A lib's forms hook (`useAppForm`), which its resources' forms use: src/form-hook.ts. */
export const libFormHook = (root: string) => `${root}/src/form-hook.ts`;

/**
 * An empty frontend lib, `@dafne/frontend-<lib>` in
 * packages/frontend/<area>/<lib> (`lib` already kebab-case, tagged
 * `area:<area>`), registered in apps/<area>/<app>.
 */
export function createFrontendLib(changes: Changes, lib: string, app: string, area: string) {
  const l = casings(words(lib));
  for (const file of LIB_FILES) {
    changes.create(`${frontendLib(l.kebab, area)}/${file}`, render(`frontend-lib/${file}`, { l, area }));
  }
  wireFrontendLib(changes, l.kebab, app);
}

/** What a lib's resource code imports: its package.json `dependencies`. */
const RESOURCE_DEPENDENCIES: Record<string, string> = {
  '@dafne/contracts': 'workspace:*',
  '@dafne/frontend-api': 'workspace:*',
  '@dafne/frontend-data-table': 'workspace:*',
  '@dafne/frontend-forms': 'workspace:*',
  '@dafne/frontend-ui': 'workspace:*',
  '@tanstack/react-form-nextjs': 'catalog:',
  'lucide-react': 'catalog:',
};

/** Sets `pkg[path]` in a package.json unless it's there (jsonc edits keep the file's layout). */
function ensureJsonValue(source: string, path: string[], value: string) {
  let node: unknown = parse(source);
  for (const part of path) {
    node = (node as Record<string, unknown> | undefined)?.[part];
  }
  if (node !== undefined) {
    return source;
  }
  return applyEdits(source, modify(source, path, value, JSON_FORMAT));
}

/**
 * Sets up a lib for a resource's frontend (packages/frontend/sales/sales-orders
 * is the model): creates the lib if missing and registers it in the app,
 * then its package.json (exports, dependencies, next-intl), its entry point
 * (index.ts), its texts (messages/) and their place in the app's
 * next-intl messages (i18n/request.ts, i18n/global.d.ts). Idempotent.
 */
export function wireResourceLib(changes: Changes, names: ResourceNames, target: LibTarget) {
  const root = target.root;
  if (!changes.exists(`${root}/package.json`)) {
    createFrontendLib(changes, target.lib, target.app, target.area);
  } else {
    wireFrontendLib(changes, target.lib, target.app);
  }
  // A lib from before the hook: its forms import it too.
  if (!changes.exists(libFormHook(root))) {
    changes.create(libFormHook(root), render('frontend-lib/src/form-hook.ts', { l: casings(words(target.lib)) }));
  }

  const sub = target.sub;
  const src = `./${target.dir.slice(root.length + 1)}`;
  changes.update(`${root}/package.json`, (source) => {
    const exports: [string, string][] = [
      [sub ? `./${sub.slice(0, -1)}` : '.', `${src}/index.ts`],
      [`./${sub}actions`, `${src}/actions.ts`],
      [`./${sub}schema`, `${src}/schema.ts`],
      [`./${sub}server`, `${src}/server.ts`],
      [`./${sub}components/*`, `${src}/components/*.tsx`],
      ['./form-hook', './src/form-hook.ts'],
    ];
    for (const [key, value] of exports) {
      source = ensureJsonValue(source, ['exports', key], value);
    }
    for (const [name, version] of Object.entries(RESOURCE_DEPENDENCIES)) {
      source = ensureJsonValue(source, ['dependencies', name], version);
    }
    source = ensureJsonValue(source, ['peerDependencies', 'next-intl'], 'catalog:');
    return ensureJsonValue(source, ['devDependencies', 'next-intl'], 'catalog:');
  });

  // The entry point: plain data only (table config, texts, types).
  const index = `${target.dir}/index.ts`;
  const lines = [
    `export * from "./${names.p.kebab}-table.ts";`,
    'export * from "./messages/index.ts";',
    'export type * from "./types.ts";',
  ];
  if (!changes.exists(index)) {
    changes.create(index, render('frontend-lib-resource/index.ts', { ...names, pkg: target.pkg }));
  }
  changes.update(index, (source) => {
    source = source.replace(/^export \{\};\n?/m, '');
    const missing = lines.filter((line) => !source.includes(line));
    return missing.length ? `${source.replace(/\n*$/, '\n')}${missing.join('\n')}\n` : source;
  });

  const messages = libMessagesDir(target);
  for (const file of ['en.ts', 'it.ts', 'index.ts']) {
    if (!changes.exists(`${messages}/${file}`)) {
      changes.create(`${messages}/${file}`, render(`frontend-lib-resource/messages/${file}`, names));
    }
  }
  wireLibMessages(changes, names, target);
}

/** The app's configuration of a lib, apps/<area>/<app>/lib/<lib>.ts, created (its header) if missing. */
function ensureAppConfig(changes: Changes, target: Pick<LibTarget, 'app' | 'lib'>): string {
  const path = appConfigFile(target);
  if (!changes.exists(path)) {
    changes.create(path, render('frontend-lib-resource/app/config.ts', { libPkg: frontendPackage(target.lib) }));
  }
  return path;
}

/**
 * `<plural>HiddenFields` (none hidden: `hiddenFields<<S>Detail>([])`) in
 * the app's configuration of the lib (lib/<lib>.ts), before the
 * resource's table if it's there: the fields of a lib's resource the app
 * doesn't show, which its pages pass to <HiddenFields>. Idempotent.
 */
export function wireHiddenFields(changes: Changes, { s, p }: ResourceNames, target: Pick<LibTarget, 'app' | 'lib'>) {
  const path = ensureAppConfig(changes, target);
  const name = `${p.camel}HiddenFields`;
  changes.update(path, (source) =>
    editSource(path, source, (file) => {
      if (file.getVariableDeclaration(name)) {
        return;
      }
      ensureNamedImport(file, '@dafne/frontend-ui/lib/hidden-fields', 'hiddenFields');
      // `import type { … }`, or one more name on the line there is.
      if (file.getImportDeclaration('@dafne/contracts')) {
        ensureNamedImport(file, '@dafne/contracts', `${s.pascal}Detail`, { typeOnly: true });
      } else {
        insertImportLine(file, `type { ${s.pascal}Detail }`, '@dafne/contracts');
      }
      const declaration = `/** The ${p.lower} fields this app doesn't show: the table, the detail and the form leave them out (<HiddenFields>). */\nexport const ${name} = hiddenFields<${s.pascal}Detail>([]);\n`;
      // Before the table, which may take it (a const can't be read before it).
      const table = file.getVariableStatement(`${p.camel}Table`);
      if (table) {
        file.insertText(table.getStart(true), `${declaration}\n`);
        return;
      }
      const text = file.getFullText().replace(/\n*$/, '\n');
      file.replaceWithText(`${text}\n${declaration}`);
    }),
  );
}

/**
 * `<plural>Table = define<Plural>Table({ path, hidden })` in the app's
 * configuration of the lib (lib/<lib>.ts), with `define<Plural>Table`
 * imported from `from` (default the resource's package): the table its
 * pages read (path, sort, filters). `hidden` adds the resource's hidden
 * fields (`wireHiddenFields`) and passes them. Idempotent.
 */
export function wireAppTable(
  changes: Changes,
  names: ResourceNames,
  target: Pick<LibTarget, 'app' | 'lib'> & { pkg?: string },
  { from = target.pkg ?? frontendPackage(target.lib), route = `/${names.p.kebab}`, hidden = true }: { from?: string; route?: string; hidden?: boolean } = {},
) {
  const { p } = names;
  if (hidden) {
    wireHiddenFields(changes, names, target);
  }
  const path = ensureAppConfig(changes, target);
  const name = `${p.camel}Table`;
  changes.update(path, (source) =>
    editSource(path, source, (file) => {
      if (file.getVariableDeclaration(name)) {
        return;
      }
      ensureNamedImport(file, from, `define${p.pascal}Table`);
      const props = [`  path: "${route}",`, ...(hidden ? [`  hidden: ${p.camel}HiddenFields,`] : [])];
      const text = file.getFullText().replace(/\n*$/, '\n');
      file.replaceWithText(
        `${text}\n/** This app's ${p.lower} table (${from}), on ${route}. */\nexport const ${name} = define${p.pascal}Table({\n${props.join('\n')}\n});\n`,
      );
    }),
  );
}

/** The app's next-intl setup. */
export const i18nRequest = (app: string) => `${frontendApp(app)}/i18n/request.ts`;
export const i18nTypes = (app: string) => `${frontendApp(app)}/i18n/global.d.ts`;

/**
 * Merges a lib's texts into the app's next-intl messages, under the
 * resource's namespace: `<ns>: <PLURAL>_MESSAGES[locale]` in
 * i18n/request.ts, `<ns>: <Plural>Messages` in the `Messages` type of
 * i18n/global.d.ts. Warns when a file isn't as expected.
 */
export function wireLibMessages(changes: Changes, { p }: ResourceNames, target: LibTarget) {
  wireMessages(changes, target.app, {
    ns: p.camel,
    value: `${p.constant}_MESSAGES`,
    type: `${p.pascal}Messages`,
    pkg: target.pkg,
  });
}

/** A lib's catalogs as an app merges them: `<ns>: <value>[locale]`, typed `<ns>: <type>`, both from `pkg`. */
export interface LibMessages {
  ns: string;
  value: string;
  type: string;
  pkg: string;
}

/**
 * Merges a lib's texts into apps/<area>/<app>'s next-intl messages (i18n/request.ts)
 * and their `Messages` type (i18n/global.d.ts), unless they're there. Warns
 * when a file isn't as expected.
 */
export function wireMessages(changes: Changes, app: string, { ns, value, type, pkg }: LibMessages) {
  const target = { app, pkg };
  const request = i18nRequest(target.app);
  if (!changes.exists(request)) {
    changes.warn(`${request} not found: merge ${value} (${target.pkg}) into the app's messages by hand.`);
  } else {
    changes.update(request, (source) =>
      editSource(request, source, (file) => {
        // The libs' catalogs: `messages: { … }`, or the last argument of
        // `messages: mergeMessages(<app's json>, { … })`.
        const object = () => {
          for (const a of file.getDescendantsOfKind(SyntaxKind.PropertyAssignment)) {
            if (a.getName() !== 'messages') {
              continue;
            }
            const init = a.getInitializer();
            const literal = Node.isCallExpression(init) ? init.getArguments().at(-1) : init;
            if (Node.isObjectLiteralExpression(literal)) {
              return literal as ObjectLiteralExpression;
            }
          }
          return undefined;
        };
        const messages = object();
        if (!messages) {
          return void changes.warn(`${request}: no \`messages: { … }\`: merge ${value} by hand.`);
        }
        if (messages.getProperty(ns)) {
          return;
        }
        // The locale variable the other catalogs are indexed with.
        const locale =
          messages
            .getProperties()
            .map((prop) => /\[(\w+)\]$/.exec(prop.getText())?.[1])
            .find(Boolean) ?? 'locale';
        ensureNamedImport(file, target.pkg, value);
        const fresh = object()!;
        appendToList(file, fresh, fresh.getProperties(), `${ns}: ${value}[${locale}]`);
      }),
    );
  }

  const types = i18nTypes(target.app);
  if (!changes.exists(types)) {
    changes.warn(`${types} not found: add ${ns}: ${type} (${target.pkg}) to the app's Messages type by hand.`);
  } else {
    changes.update(types, (source) =>
      editSource(types, source, (file) => {
        const messages = () =>
          file
            .getDescendantsOfKind(SyntaxKind.PropertySignature)
            .find((prop) => prop.getName() === 'Messages' && prop.getFirstAncestorByKind(SyntaxKind.InterfaceDeclaration)?.getName() === 'AppConfig');
        const literal = () => messages()?.getTypeNode()?.getFirstDescendantByKind(SyntaxKind.TypeLiteral) ?? messages()?.getTypeNode()?.asKind(SyntaxKind.TypeLiteral);
        if (!messages()) {
          return void changes.warn(`${types}: no AppConfig.Messages: add ${ns}: ${type} by hand.`);
        }
        if (literal()?.getProperty(ns)) {
          return;
        }
        if (!file.getImportDeclaration((d) => d.getModuleSpecifierValue() === target.pkg)) {
          insertImportLine(file, `type { ${type} }`, target.pkg);
        } else {
          ensureNamedImport(file, target.pkg, type, { typeOnly: true });
        }
        const typeLiteral = literal();
        if (!typeLiteral) {
          const node = messages()!.getTypeNode()!;
          node.replaceWithText(`${node.getText()} & { ${ns}: ${type} }`);
          return;
        }
        const members = typeLiteral.getMembers();
        const last = members[members.length - 1];
        if (!last) {
          return void typeLiteral.replaceWithText(`{ ${ns}: ${type} }`);
        }
        const text = file.getFullText();
        const lineStart = text.lastIndexOf('\n', last.getStart() - 1) + 1;
        const indent = /^[ \t]*/.exec(text.slice(lineStart))![0];
        const semicolon = last.getText().trimEnd().endsWith(';') ? '' : ';';
        file.insertText(last.getEnd(), `${semicolon}\n${indent}${ns}: ${type};`);
      }),
    );
  }
}

/** The frontend's change log lib: the history sheet and its texts. */
export const CHANGELOG_FRONTEND_LIB = 'changelog';

/** Whether the workspace has @dafne/frontend-changelog; warns when it hasn't. */
export function hasChangelogFrontend(changes: Changes): boolean {
  const dir = frontendLibPath(changes, CHANGELOG_FRONTEND_LIB, PLATFORM_AREA);
  if (changes.exists(`${dir}/package.json`)) {
    return true;
  }
  changes.warn(`${dir} not found: the detail page gets no history (${frontendPackage(CHANGELOG_FRONTEND_LIB)} shows it).`);
  return false;
}

/**
 * Sets up the history of a resource's pages (idempotent):
 * @dafne/frontend-changelog registered in the app (as `wireFrontendLib`)
 * with its texts under `changelog`, and a dependency of the resource's lib
 * when the code is in one (its package.json must exist).
 */
export function wireChangelogFrontend(changes: Changes, target: FrontendTarget) {
  const pkg = frontendPackage(CHANGELOG_FRONTEND_LIB);
  wireFrontendLib(changes, CHANGELOG_FRONTEND_LIB, target.app);
  if (target.kind === 'lib') {
    ensureDependency(changes, `${target.root}/package.json`, pkg, 'workspace:*');
  }
  wireMessages(changes, target.app, { ns: 'changelog', value: 'CHANGELOG_MESSAGES', type: 'ChangelogMessages', pkg });
}

/** The frontend's users lib: `UserHoverCard`, for a detail's created/updated by. */
export const USERS_FRONTEND_LIB = 'users';

/**
 * Sets up what a detail component needs for its users (idempotent):
 * @dafne/frontend-users registered in the app (as `wireFrontendLib`) with
 * its texts under `users` (the roles `UserHoverCard` shows), and a
 * dependency of the resource's lib when the code is in one. Warns when the
 * workspace has no users lib.
 */
export function wireUsersFrontend(changes: Changes, target: FrontendTarget) {
  const pkg = frontendPackage(USERS_FRONTEND_LIB);
  if (!frontendAreaOf(changes, USERS_FRONTEND_LIB)) {
    changes.warn(`${pkg} not found: the detail's created/updated by import its UserHoverCard.`);
    return;
  }
  wireFrontendLib(changes, USERS_FRONTEND_LIB, target.app);
  if (target.kind === 'lib' && target.lib !== USERS_FRONTEND_LIB) {
    ensureDependency(changes, `${target.root}/package.json`, pkg, 'workspace:*');
  }
  wireMessages(changes, target.app, { ns: 'users', value: 'USERS_MESSAGES', type: 'UsersMessages', pkg });
}
