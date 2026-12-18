import type { Tree } from '@nx/devkit';
import { casings, words } from '../../core/names.ts';
import { render } from '../../core/templates.ts';
import { AREA_NAME } from '../../core/areas.ts';
import {
  appModule,
  appPackage,
  appToRoot,
  areaRules,
  backendApp,
  backendLib,
  backendPackage,
  BACKEND_PORTS,
  databaseLib,
  databasePackage,
  libPath,
  nextFreePort,
  PLATFORM_AREA,
  tableAreas,
} from '../../core/workspace.ts';
import { ensureAppLib, ensureReference } from '../../wiring/backend.ts';
import { addArea } from '../backend-area/generator.ts';
import { runGenerator } from '../run.ts';

export interface BackendAppSchema {
  name: string;
  /** Default port of `nest start` (PORT overrides it): the first free 3xxx port of the workspace when missing. */
  port?: number;
  /**
   * Its area (one lowercase word): the tables of its database
   * (`@dafne/backend-database-<area>`) and the app its users sign in to
   * (`SessionModule.forRoot({ app: '<area>' })`). Default: the first word
   * of the name (billing-api → billing). Created when missing.
   */
  area?: string;
  force?: boolean;
}

/** Template → path in the app (dotfiles are kept without the dot in templates/). */
const FILES: Record<string, (app: string) => string> = {
  'package.json': () => 'package.json',
  'nest-cli.json': () => 'nest-cli.json',
  'tsconfig.json': () => 'tsconfig.json',
  'tsconfig.build.json': () => 'tsconfig.build.json',
  'rspack.config.js': () => 'rspack.config.js',
  'vitest.config.ts': () => 'vitest.config.ts',
  prettierrc: () => '.prettierrc',
  'oxlintrc.json': () => '.oxlintrc.json',
  gitignore: () => '.gitignore',
  'env.example': () => '.env.example',
  'src/main.ts': () => 'src/main.ts',
  'src/telemetry.ts': () => 'src/telemetry.ts',
  'src/controller.ts': (app) => `src/${app}.controller.ts`,
  'src/controller.spec.ts': (app) => `src/${app}.controller.spec.ts`,
};

/** The auth libs every app's root module imports: sign-in and @Can. */
const AUTH_AREA = 'auth';
const AUTH_LIBS = ['session', 'permissions'];

/**
 * A NestJS app in apps/<area>/<rest> (appDir: billing-api → apps/billing/api), built like apps/sales/api (nest + rspack, vitest
 * with SWC, oxlint): a root module with the database of its area (created
 * when missing), the sessions of apps/auth/api, the permissions and the cache
 * they need, and a health controller.
 * Backend libs are added with `dafne g backend-lib|backend-resource ... --app <name>`.
 */
export default async function backendAppGenerator(tree: Tree, options: BackendAppSchema) {
  return runGenerator(tree, options, (changes) => {
    const parts = words(options.name);
    if (!parts.length || !/^[a-z]/.test(parts[0])) {
      throw new Error(`"${options.name}" must start with a letter.`);
    }
    const a = casings(parts);
    const area = (options.area ?? parts[0]).trim();
    if (!AREA_NAME.test(area)) {
      throw new Error(`The area "${area}" must be one lowercase word (letters and digits): pass --area.`);
    }
    const newArea = !areaRules(changes).has(area);
    if (newArea) {
      addArea(changes, area, { tables: true });
    } else if (!tableAreas(changes).includes(area)) {
      throw new Error(`The area "${area}" has no schema package (${databaseLib(area)}): pick another --area, or a new one.`);
    }

    const dir = backendApp(a.kebab);
    const data = { a, area, port: options.port ?? nextFreePort(changes, BACKEND_PORTS), root: appToRoot(a.kebab), dir };
    for (const [template, path] of Object.entries(FILES)) {
      changes.create(`${dir}/${path(a.kebab)}`, render(`app/${template}`, data));
    }
    changes.create(appModule(a.kebab), render('app/src/module.ts', data));
    ensureReference(changes, 'tsconfig.json', `./${dir}`);
    // What the root module imports: the database, its tables, sign-in, permissions.
    ensureAppLib(changes, a.kebab, backendLib('database', PLATFORM_AREA), backendPackage('database'));
    ensureAppLib(changes, a.kebab, databaseLib(area), databasePackage(area));
    for (const lib of AUTH_LIBS) {
      ensureAppLib(changes, a.kebab, libPath(changes, lib, AUTH_AREA), backendPackage(lib));
    }

    return {
      next: [
        'pnpm install   # installs the app and links it',
        'pnpm nx sync   # TypeScript project references',
        `cp ${dir}/.env.example ${dir}/.env`,
        `pnpm dafne g backend-resource <name> --area ${area} --app ${a.kebab}   # or g backend-lib`,
        ...(newArea
          ? [
              `pnpm dafne db generate ${databasePackage(area)} --name init   # after its first table: creates the "${area}" schema`,
              `# who may use it: '${area}' in APPS of apps/auth/api (admins give it on the user's page; a user created from its web app gets it), DEFAULT_APPS for sign-ups`,
            ]
          : []),
        `pnpm dafne dev ${appPackage(a.kebab)}`,
      ],
    };
  });
}
