import type { Tree } from '@nx/devkit';
import { libName } from '../../core/frontend-target.ts';
import { idSpec } from '../../core/id.ts';
import { resourceNames } from '../../core/names.ts';
import { areaOf, databasePackage, DEFAULT_APP, DEFAULT_AREA, tableAreas } from '../../core/workspace.ts';
import { addField } from '../../fields/operations.ts';
import { parseFieldSpec } from '../../fields/parse.ts';
import { BACKEND_RESOURCE, backendPieces, tableFile } from '../../pieces/backend.ts';
import { generatePieces } from '../../pieces/pieces.ts';
import { syncOne } from '../../sync/resource.ts';
import { addChangelog, partitionTable } from '../../wiring/changelog.ts';
import { resourceMessages, syncMessages } from '../../wiring/messages.ts';
import { addPermissions, CRUD_ACTIONS, permissionSubject, wirePermissionsLib } from '../../wiring/permissions.ts';
import { runGenerator } from '../run.ts';

export interface BackendResourceSchema {
  name: string;
  /** Fields of the new table, as `name:type[:option…]` (see fields/parse.ts). */
  fields?: string[];
  /** The primary key: serial (default), uuid or varchar. */
  idType?: string;
  /** Length of a varchar id (default 36). */
  idLength?: number;
  /**
   * Area of a new lib and of the table (database-<area>): core or sales.
   * Default: the lib's (with `lib`), else sales.
   */
  area?: string;
  app?: string;
  /** An existing backend lib the module goes into (packages/backend/<area>/<lib>/src/<plural>); default a lib of its own. */
  lib?: string;
  /** Turn on its change log (see wiring/changelog.ts), once the fields are in. */
  changelog?: boolean;
  /** With `changelog`: a partition of changelog.change of its own. */
  partition?: boolean;
  /**
   * Its writes need its permissions (default true): `<Singular>` in the
   * catalog (@dafne/contracts' PERMISSIONS) with create, update, delete,
   * their labels, @Can on the routes, and a migration giving them to the
   * group of all users (see wiring/permissions.ts).
   */
  permissions?: boolean;
  force?: boolean;
}

/**
 * A whole backend resource: contract, Drizzle table, Nest lib with service
 * and controller, in a lib of its own or, with `lib`, in a folder of an
 * existing one (packages/backend/<area>/<lib>/src/<plural>). The fields go into the new table before anything is
 * written; then the contract, the service and their specs are synced with
 * them. The table starts with only its `id` (serial, uuid or varchar, see
 * core/id.ts) and the audit columns.
 */
export default async function backendResourceGenerator(tree: Tree, options: BackendResourceSchema) {
  return runGenerator(tree, options, async (changes) => {
    const names = resourceNames(options.name);
    const fields = (options.fields ?? []).map(parseFieldSpec);
    const id = idSpec(options.idType, options.idLength);
    const lib = options.lib ? libName(options.lib) : names.p.kebab;
    const area = options.area ?? areaOf(changes, lib) ?? DEFAULT_AREA;
    const areas = tableAreas(changes);
    if (!areas.includes(area)) {
      throw new Error(`area "${area}" has no tables: a resource goes into ${areas.join(', ')} (or a new area: dafne g backend-area).`);
    }
    if (changes.exists(tableFile(changes, names, area)) && !options.force) {
      throw new Error(`${tableFile(changes, names, area)} already exists: the resource "${names.p.kebab}" is there already.`);
    }

    const app = options.app ?? DEFAULT_APP;
    const permissions = options.permissions ?? true;
    generatePieces(backendPieces, BACKEND_RESOURCE, { changes, names, app, lib, id, area, permissions });
    const grant = permissions ? addPermissions(changes, names, CRUD_ACTIONS, app) : undefined;
    if (permissions) {
      wirePermissionsLib(changes, lib, app);
    }

    for (const spec of fields) {
      for (const note of addField(changes, names.p.kebab, spec).notes) {
        // The table is new: it has no rows a NOT NULL column could break.
        if (!note.includes('already has rows')) {
          changes.warn(note);
        }
      }
    }
    // A varchar id is the client's: the sync puts it in the body too.
    if (fields.length || id.type === 'varchar') {
      const report = await syncOne(changes, names.p.kebab);
      for (const warning of report.warnings) {
        changes.warn(warning);
      }
      for (const key of report.unknown) {
        changes.warn(`contract: ${key} isn't a column.`);
      }
    }

    syncMessages(changes, { contracts: resourceMessages(names).contracts });

    if (options.partition && !options.changelog) {
      throw new Error('partition is only with changelog.');
    }
    // After the sync: the change log logs the body's fields.
    const migration = options.changelog
      ? addChangelog(changes, names, { partition: options.partition, app: options.app ?? DEFAULT_APP }).migration
      : undefined;

    return {
      next: [
        'pnpm install   # links the new package',
        'pnpm nx sync   # TypeScript project references',
        ...(fields.length ? [] : ['Add the real fields to the table, then:']),
        `pnpm dafne db generate ${databasePackage(area)} --name add-${names.s.kebab}   # the table migration`,
        ...(migration ? [`pnpm dafne db migrate   # also creates changelog.${partitionTable(names)} (${migration})`] : []),
        ...(grant ? [`pnpm dafne db migrate   # gives the ${permissionSubject(names)} permissions to all users (${grant})`] : []),
        ...(options.changelog ? [`Check the logged fields in ${names.s.kebab}.changelog.ts as the table grows`] : []),
        `pnpm dafne test @dafne/backend-${lib}`,
      ],
    };
  });
}
