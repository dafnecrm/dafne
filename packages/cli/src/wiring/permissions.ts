import { posix } from 'node:path';
import { Node, type ObjectLiteralExpression, type SourceFile } from 'ts-morph';
import type { Changes } from '../core/changes.ts';
import type { FrontendTarget } from '../core/frontend-target.ts';
import type { ResourceNames } from '../core/names.ts';
import {
  appModule,
  backendApp,
  backendLib,
  backendPackage,
  CONTRACTS_SRC,
  databaseLib,
  frontendApp,
  frontendLib,
  frontendPackage,
  libPath,
} from '../core/workspace.ts';
import { appendToList, editSource, ensureArrayElement, ensureNamedImport, arrayProperty, decoratorObject, insertListElement, variableObject } from './ast.ts';
import { ensureDependency, ensureReference } from './backend.ts';
import { addCustomMigration, migrationFolders } from './migrations.ts';

/*
 * A resource's permissions (docs/architecture.md, "Permissions"): its
 * subject and actions in the catalog (@dafne/contracts' PERMISSIONS), their
 * labels in the user groups' page, a migration giving them to the group of
 * all users (so nothing changes for anyone until an admin says so), and
 * @Can on the controller's routes.
 */

export const PERMISSIONS_FILE = `${CONTRACTS_SRC}/permissions.ts`;
const PERMISSIONS_LIB = 'permissions';
const PERMISSIONS_AREA = 'auth';
export const PERMISSIONS_PACKAGE = backendPackage(PERMISSIONS_LIB);
const PERMISSIONS_DIR = backendLib(PERMISSIONS_LIB, PERMISSIONS_AREA);
export const AUTH_MIGRATIONS = `${databaseLib(PERMISSIONS_AREA)}/migrations`;
const USER_GROUPS_MESSAGES = (locale: string) => `${frontendLib('user-groups', PERMISSIONS_AREA)}/src/messages/${locale}.ts`;

/** The actions of a CRUD resource. */
export const CRUD_ACTIONS = ['create', 'update', 'delete'] as const;

/** A resource's permission subject: its singular in PascalCase (`Invoice`). */
export const permissionSubject = ({ s }: ResourceNames) => s.pascal;

/** The PERMISSIONS object of the catalog. */
const catalog = (file: SourceFile) => variableObject(file, 'PERMISSIONS');

/** A subject's entry in the catalog (`Invoice: [...]`), if any. */
function subjectEntry(object: ObjectLiteralExpression, subject: string) {
  const prop = object.getProperty(subject);
  const init = prop && Node.isPropertyAssignment(prop) ? prop.getInitializer() : undefined;
  return init && Node.isArrayLiteralExpression(init) ? init : undefined;
}

/** The actions of `subject` in the catalog; undefined when it has none, or there is no catalog. */
export function permissionActions(changes: Changes, subject: string): string[] | undefined {
  const source = changes.read(PERMISSIONS_FILE);
  if (source === undefined) {
    return undefined;
  }
  let actions: string[] | undefined;
  editSource(PERMISSIONS_FILE, source, (file) => {
    actions = subjectEntry(catalog(file), subject)
      ?.getElements()
      .map((e) => e.getText().replace(/^['"`]|['"`]$/g, ''));
  });
  return actions;
}

/**
 * Adds `subject: [actions]` to the catalog, or the actions it lacks to its
 * entry. Returns the actions added; none (and a warning) without a catalog.
 */
export function ensurePermission(changes: Changes, subject: string, actions: readonly string[]): string[] {
  if (!changes.exists(PERMISSIONS_FILE)) {
    changes.warn(`${PERMISSIONS_FILE} not found: add ${subject}: [${actions.map((a) => `'${a}'`).join(', ')}] to PERMISSIONS by hand.`);
    return [];
  }
  const missing = actions.filter((action) => !(permissionActions(changes, subject) ?? []).includes(action));
  if (!missing.length) {
    return [];
  }
  changes.update(PERMISSIONS_FILE, (source) =>
    editSource(PERMISSIONS_FILE, source, (file) => {
      const q = file.getFullText().includes("['") ? "'" : '"';
      const quoted = (action: string) => `${q}${action}${q}`;
      const entry = subjectEntry(catalog(file), subject);
      if (entry) {
        for (const action of missing) {
          appendToList(file, subjectEntry(catalog(file), subject)!, subjectEntry(catalog(file), subject)!.getElements(), quoted(action));
        }
        return;
      }
      appendToList(file, catalog(file), catalog(file).getProperties(), `${subject}: [${missing.map(quoted).join(', ')}]`);
    }),
  );
  return missing;
}

/**
 * The labels of the user groups' permissions page
 * (@dafne/frontend-user-groups messages): `subjects.<subject>` (the
 * resource's title, in every language: the Italian one to translate) and
 * `actions.<action>` for an action it lacks. Kept sorted, as written.
 */
export function ensurePermissionLabels(changes: Changes, names: ResourceNames, actions: readonly string[]) {
  const subject = permissionSubject(names);
  let added = false;
  for (const locale of ['en', 'it']) {
    const path = USER_GROUPS_MESSAGES(locale);
    if (!changes.exists(path)) {
      changes.warn(`${path} not found: add the label of the ${subject} permissions by hand (subjects.${subject}).`);
      continue;
    }
    changes.update(path, (source) =>
      editSource(path, source, (file) => {
        // permissions: { actions: {…}, subjects: {…} }
        const objectOf = (node: Node | undefined) => {
          const init = node && Node.isPropertyAssignment(node) ? node.getInitializer() : undefined;
          return init && Node.isObjectLiteralExpression(init) ? init : undefined;
        };
        const object = (key: string) => () => {
          const section = file
            .getDescendants()
            .map((n) => (Node.isPropertyAssignment(n) && n.getName() === 'permissions' ? objectOf(n) : undefined))
            .find((o) => o?.getProperty('subjects'));
          return objectOf(section?.getProperty(key));
        };
        const labels: [string, string, string][] = [
          ['subjects', subject, names.p.title],
          ...actions.map((action): [string, string, string] => ['actions', action, action]),
        ];
        for (const [key, name, text] of labels) {
          if (!object(key)()) {
            changes.warn(`${path}: no ${key} object: add the label ${key}.${name} by hand.`);
            continue;
          }
          if (object(key)()!.getProperty(name)) {
            continue;
          }
          if (locale === 'it' || key === 'actions') {
            added = true;
          }
          const q = /:\s*'/.test(object(key)()!.getText()) ? "'" : '"';
          const element = `${name}: ${q}${text.replace(new RegExp(q, 'g'), `\\${q}`)}${q}`;
          const properties = object(key)()!.getProperties();
          const index = properties.findIndex((p) => Node.isPropertyAssignment(p) && p.getName().localeCompare(name) > 0);
          if (index > 0) {
            insertListElement(file, properties, index, element);
          } else if (index === 0) {
            file.insertText(properties[0]!.getStart(), `${element},\n${indentOf(file, properties[0]!.getStart())}`);
          } else {
            appendToList(file, object(key)()!, properties, element);
          }
        }
      }),
    );
  }
  if (added) {
    changes.warn(`Check the labels of the ${subject} permissions in ${USER_GROUPS_MESSAGES('it')} (and actions in en.ts): they were copied from the names.`);
  }
}

/** Whitespace at the start of the line holding `pos`. */
function indentOf(file: SourceFile, pos: number) {
  const text = file.getFullText();
  return /^[ \t]*/.exec(text.slice(text.lastIndexOf('\n', pos - 1) + 1))![0];
}

/** The app name a backend app checks sessions for (`SessionModule.forRoot({ app })`), default `sales`. */
export function sessionApp(changes: Changes, app: string): string {
  const match = /SessionModule\.forRoot\(\s*\{[^}]*\bapp:\s*['"]([^'"]+)['"]/.exec(changes.read(appModule(app)) ?? '');
  return match?.[1] ?? 'sales';
}

/** Whether a migration of the auth schema gives `subject.action` already (the init's seed included). */
const granted = (changes: Changes, app: string, permission: string) =>
  migrationFolders(changes, AUTH_MIGRATIONS).some((m) =>
    new RegExp(`'${app}',\\s*'${permission.replace('.', '\\.')}'`).test(changes.read(`${AUTH_MIGRATIONS}/${m}/migration.sql`) ?? ''),
  );

/**
 * A migration of @dafne/backend-database-auth giving the group of all
 * users (`all_users`) the actions of `subject` in `app` that no migration
 * gives yet: until an admin takes them away, everyone keeps doing what
 * they did. Returns its folder, if one was needed.
 */
export function addPermissionGrant(changes: Changes, names: ResourceNames, actions: readonly string[], app: string): string | undefined {
  const subject = permissionSubject(names);
  const permissions = actions.map((action) => `${subject}.${action}`).filter((permission) => !granted(changes, app, permission));
  if (!permissions.length) {
    return undefined;
  }
  if (!changes.exists(`${databaseLib(PERMISSIONS_AREA)}/package.json`)) {
    changes.warn(`${databaseLib(PERMISSIONS_AREA)} not found: give ${permissions.join(', ')} to the group of all users by hand.`);
    return undefined;
  }
  const sql = [
    `-- The ${names.p.lower} permissions, to the group of all users: nothing changes until an admin says so.`,
    ...permissions.map(
      (permission, index) =>
        `${index ? '--> statement-breakpoint\n' : ''}INSERT INTO "auth"."user_group_permission" ("group_id", "app", "permission")\n` +
        `SELECT "id", '${app}', '${permission}' FROM "auth"."user_group" WHERE "all_users"\n` +
        'ON CONFLICT DO NOTHING;',
    ),
    '',
  ].join('\n');
  return addCustomMigration(changes, AUTH_MIGRATIONS, `permissions-${names.p.kebab}`, sql);
}

/**
 * Everything but the routes: the catalog, the labels and the grant.
 * Returns the migration created, if any.
 */
export function addPermissions(changes: Changes, names: ResourceNames, actions: readonly string[], backend: string): string | undefined {
  const subject = permissionSubject(names);
  ensurePermission(changes, subject, actions);
  if (!permissionActions(changes, subject)) {
    return undefined;
  }
  ensurePermissionLabels(changes, names, actions);
  return addPermissionGrant(changes, names, actions, sessionApp(changes, backend));
}

/** `PermissionsModule` in the module's imports (AbilityGuard and the user's permissions, for @Can). */
export function wirePermissionsModule(changes: Changes, path: string) {
  if (!changes.exists(path)) {
    changes.warn(`${path} not found: import PermissionsModule (${PERMISSIONS_PACKAGE}) in the module by hand.`);
    return;
  }
  changes.update(path, (source) =>
    editSource(path, source, (file) => {
      ensureNamedImport(file, PERMISSIONS_PACKAGE, 'PermissionsModule');
      ensureArrayElement(file, arrayProperty(file, () => decoratorObject(file, 'Module'), 'imports'), 'PermissionsModule');
    }),
  );
}

/**
 * `@Can('<action>', '<subject>')` on a controller's method, after its route
 * decorator; skipped when it has a @Can.
 */
export function ensureCan(changes: Changes, path: string, method: string, action: string, subject: string) {
  if (!changes.exists(path)) {
    changes.warn(`${path} not found: put @Can('${action}', '${subject}') on its route by hand.`);
    return;
  }
  changes.update(path, (source) =>
    editSource(path, source, (file) => {
      const found = file
        .getClasses()
        .find((k) => k.getDecorator('Controller'))
        ?.getMethod(method);
      if (!found) {
        changes.warn(`${path}: no ${method} method: put @Can('${action}', '${subject}') on its route by hand.`);
        return;
      }
      if (found.getDecorator('Can')) {
        return;
      }
      const route = found.getDecorators()[0];
      const q = /@(?:Get|Post|Put|Delete|Patch)\(\s*"/.test(file.getFullText()) ? '"' : "'";
      const can = `@Can(${q}${action}${q}, ${q}${subject}${q})`;
      if (route) {
        file.insertText(route.getEnd(), `\n${indentOf(file, route.getStart())}${can}`);
      } else {
        file.insertText(found.getStart(), `${can}\n${indentOf(file, found.getStart())}`);
      }
      ensureNamedImport(file, PERMISSIONS_PACKAGE, 'Can');
    }),
  );
}

/**
 * The lib depends on @dafne/backend-permissions (and references it); the
 * app too, with its npm dependencies (rspack loads them from the app).
 */
export function wirePermissionsLib(changes: Changes, lib: string, app: string) {
  const libDir = libPath(changes, lib);
  ensureDependency(changes, `${libDir}/package.json`, PERMISSIONS_PACKAGE, 'workspace:*');
  if (changes.exists(`${libDir}/tsconfig.json`)) {
    ensureReference(changes, `${libDir}/tsconfig.json`, posix.relative(libDir, PERMISSIONS_DIR));
  }
  const appDir = backendApp(app);
  if (!changes.exists(`${appDir}/package.json`)) {
    changes.warn(`${appDir}/package.json not found: add ${PERMISSIONS_PACKAGE} to the app by hand.`);
    return;
  }
  const json = changes.read(`${PERMISSIONS_DIR}/package.json`);
  const deps = json ? ((JSON.parse(json) as { dependencies?: Record<string, string> }).dependencies ?? {}) : {};
  for (const [dep, version] of Object.entries({ [PERMISSIONS_PACKAGE]: 'workspace:*', ...deps })) {
    ensureDependency(changes, `${appDir}/package.json`, dep, version);
  }
  for (const tsconfig of ['tsconfig.json', 'tsconfig.build.json']) {
    if (changes.exists(`${appDir}/${tsconfig}`)) {
      ensureReference(changes, `${appDir}/${tsconfig}`, `../../${PERMISSIONS_DIR}`);
    }
  }
  ensureReference(changes, 'tsconfig.json', `./${PERMISSIONS_DIR}`);
}

export const PERMISSIONS_FRONTEND_PACKAGE = frontendPackage(PERMISSIONS_LIB);

/**
 * The actions of a resource's permissions the pages check (`<Can>`): its
 * catalog entry's, when the frontend app has @dafne/frontend-permissions
 * (its layout's PermissionsProvider); undefined otherwise, warned when
 * the resource has permissions the app doesn't check.
 */
export function frontendPermissions(changes: Changes, names: ResourceNames, app: string): string[] | undefined {
  const actions = permissionActions(changes, permissionSubject(names));
  if (!actions) {
    return undefined;
  }
  const json = changes.read(`${frontendApp(app)}/package.json`);
  const deps = json ? ((JSON.parse(json) as { dependencies?: Record<string, string> }).dependencies ?? {}) : {};
  if (!deps[PERMISSIONS_FRONTEND_PACKAGE]) {
    changes.warn(
      `${frontendApp(app)} doesn't check permissions (no ${PERMISSIONS_FRONTEND_PACKAGE}): the ${names.p.lower} buttons show to every user, the API refuses what they can't do.`,
    );
    return undefined;
  }
  return actions;
}

/** A lib holding the buttons depends on @dafne/frontend-permissions (the app has it already). */
export function wirePermissionsFrontend(changes: Changes, target: FrontendTarget) {
  if (target.kind === 'lib') {
    ensureDependency(changes, `${target.root}/package.json`, PERMISSIONS_FRONTEND_PACKAGE, 'workspace:*');
  }
}
