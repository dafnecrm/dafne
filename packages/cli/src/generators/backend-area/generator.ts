import type { Tree } from '@nx/devkit';
import { Node } from 'ts-morph';
import { AREA_NAME, AREAS_VARIABLE, areasObject, BOUNDARIES } from '../../core/areas.ts';
import type { Changes } from '../../core/changes.ts';
import { render } from '../../core/templates.ts';
import { areaRules, databaseLib, databasePackage } from '../../core/workspace.ts';
import { appendToList, editSource } from '../../wiring/ast.ts';
import { ensureReference } from '../../wiring/backend.ts';
import { runGenerator } from '../run.ts';

export interface BackendAreaSchema {
  name: string;
  /** Whether it gets a schema package for its tables (default true). */
  tables?: boolean;
  force?: boolean;
}

/** The area a new one builds on: it may use what core uses, and core. */
const BASE_AREA = 'core';

/** The files of an area's schema package (templates/backend-area), by path in it. */
const SCHEMA_FILES = ['package.json', 'tsconfig.json', 'drizzle.config.ts', 'vitest.config.ts', 'README.md', 'src/index.ts', 'src/schema.ts', 'src/auth.ts'];

/**
 * A backend area, packages/backend/<name>: its rule in tools/boundaries.mjs
 * (it may use platform, auth, tasks, notifications and core, like a
 * scenario) and, unless `tables` is false, its schema package
 * (@dafne/backend-database-<name>, Postgres schema <name>) for the tables
 * of its resources. Then `backend-lib` and `backend-resource` take
 * `--area <name>`.
 */
export default async function backendAreaGenerator(tree: Tree, options: BackendAreaSchema) {
  return runGenerator(tree, options, (changes) => ({
    next: ['pnpm install   # links the new package', 'pnpm nx sync   # TypeScript project references', ...addArea(changes, options.name.trim(), { tables: options.tables !== false })],
  }));
}

/**
 * Adds an area: its rule in tools/boundaries.mjs and, with `tables`, its
 * schema package. Returns the next steps that are its own (not install
 * and sync). Used by backend-area and by backend-app for an area it lacks.
 */
export function addArea(changes: Changes, area: string, { tables }: { tables: boolean }): string[] {
  if (!AREA_NAME.test(area)) {
    throw new Error(`"${area}" must be one lowercase word (letters and digits): it names the folder, the tag and the Postgres schema.`);
  }
  if (!changes.exists(BOUNDARIES)) {
    throw new Error(`${BOUNDARIES} not found: the areas are written there.`);
  }
  const rules = areaRules(changes);
  if (rules.has(area)) {
    throw new Error(`The area "${area}" exists already (${BOUNDARIES}).`);
  }
  const base = rules.get(BASE_AREA);
  if (!base) {
    throw new Error(`${BOUNDARIES} has no "${BASE_AREA}" area to build on.`);
  }
  if (tables && !changes.exists(`${databaseLib(BASE_AREA)}/package.json`)) {
    throw new Error(`${databaseLib(BASE_AREA)} not found: the schema package builds on core's.`);
  }
  addAreaRule(changes, area, [...base, BASE_AREA]);

  if (tables) {
    const dir = databaseLib(area);
    for (const file of SCHEMA_FILES) {
      changes.create(`${dir}/${file}`, render(`backend-area/${file}`, { area }));
    }
    changes.create(`${dir}/src/tables/${area}.ts`, render('backend-area/src/tables/area.ts', { area }));
    ensureReference(changes, 'tsconfig.json', `./${dir}`);
  }

  return [
    ...(tables
      ? [
          `pnpm dafne g backend-resource <name> --area ${area}   # its first table (in ${databasePackage(area)})`,
          `pnpm dafne db generate ${databasePackage(area)} --name init   # then: the migration that creates the schema and the table`,
        ]
      : []),
    `pnpm dafne g backend-lib <name> --area ${area}`,
  ];
}

/** Adds `<area>: [uses…]` at the end of AREA_RULES, in the file's quotes. */
function addAreaRule(changes: Changes, area: string, uses: string[]) {
  changes.update(BOUNDARIES, (source) =>
    editSource(BOUNDARIES, source, (file) => {
      const object = areasObject(file);
      const sample = object.getFirstDescendant((node) => Node.isStringLiteral(node))?.getText();
      const quote = sample?.startsWith("'") ? "'" : '"';
      const list = uses.map((use) => `${quote}${use}${quote}`).join(', ');
      appendToList(file, object, object.getProperties(), `${area}: [${list}]`);
    }),
  );
  changes.warn(`${BOUNDARIES}: ${AREAS_VARIABLE}.${area} may use ${uses.join(', ')}. Edit it there to change that.`);
}
