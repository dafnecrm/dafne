import { Node, Project, type ObjectLiteralExpression, type SourceFile } from 'ts-morph';

/**
 * The areas (of backend and frontend libs) and what each may depend on are written in one place,
 * tools/boundaries.mjs (`AREA_RULES`: area → the areas it uses, in
 * order), which `pnpm boundaries` enforces. The CLI reads it (the areas a
 * lib may go into, which tables a table may point to) and
 * `dafne g backend-area` adds to it.
 */
export const BOUNDARIES = 'tools/boundaries.mjs';
export const AREAS_VARIABLE = 'AREA_RULES';

/** Area → the areas it may depend on besides itself, in the file's order. */
export type BackendAreas = Map<string, string[]>;

/** A workspace without tools/boundaries.mjs (the tests' trees): this repo's areas. */
const DEFAULT_AREAS: [string, string[]][] = [
  ['platform', ['auth']],
  ['auth', ['platform']],
  ['tasks', ['platform', 'auth']],
  ['notifications', ['platform', 'auth', 'tasks']],
  ['core', ['platform', 'auth', 'tasks', 'notifications']],
  ['sales', ['platform', 'auth', 'tasks', 'notifications', 'core']],
];

const project = new Project({ useInMemoryFileSystem: true, compilerOptions: { allowJs: true } });

/** The `AREA_RULES` object literal of tools/boundaries.mjs. */
export function areasObject(file: SourceFile): ObjectLiteralExpression {
  const init = file.getVariableDeclaration(AREAS_VARIABLE)?.getInitializer();
  if (!init || !Node.isObjectLiteralExpression(init)) {
    throw new Error(`${BOUNDARIES}: no \`export const ${AREAS_VARIABLE} = { … }\`.`);
  }
  return init;
}

/** The areas of tools/boundaries.mjs (`source`), or this repo's without one. */
export function parseAreas(source: string | undefined): BackendAreas {
  if (source === undefined) {
    return new Map(DEFAULT_AREAS);
  }
  const file = project.createSourceFile('/boundaries.mjs', source, { overwrite: true });
  try {
    const areas: BackendAreas = new Map();
    for (const property of areasObject(file).getProperties()) {
      const init = Node.isPropertyAssignment(property) ? property.getInitializer() : undefined;
      if (!Node.isPropertyAssignment(property) || !init || !Node.isArrayLiteralExpression(init)) {
        throw new Error(`${BOUNDARIES}: ${AREAS_VARIABLE} must map each area to an array of areas (${property.getText()}).`);
      }
      const uses = init.getElements().map((element) => {
        if (!Node.isStringLiteral(element)) {
          throw new Error(`${BOUNDARIES}: ${AREAS_VARIABLE}.${property.getName()} must list area names (${element.getText()}).`);
        }
        return element.getLiteralText();
      });
      areas.set(property.getName().replace(/^["']|["']$/g, ''), uses);
    }
    return areas;
  } finally {
    project.removeSourceFile(file);
  }
}

/**
 * An area's name: one lowercase word, since it names the folder, the tag,
 * the Postgres schema and its `<area>Schema` variable.
 */
export const AREA_NAME = /^[a-z][a-z0-9]*$/;
