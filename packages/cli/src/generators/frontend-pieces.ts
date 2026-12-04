import type { Tree } from '@nx/devkit';
import type { Changes } from '../core/changes.ts';
import { appTarget, findFrontendTarget, libName, libTarget, type FrontendTarget } from '../core/frontend-target.ts';
import { resourceNames, type ResourceNames } from '../core/names.ts';
import { checkArea, DEFAULT_FRONTEND_APP, resourceArea } from '../core/workspace.ts';
import { FRONTEND_RESOURCE, frontendOptions, frontendPieces, type FrontendOptions } from '../pieces/frontend.ts';
import { generatePieces } from '../pieces/pieces.ts';
import { dataFiles } from '../sync/frontend.ts';
import { loggedFields } from '../wiring/changelog.ts';
import { hasChangelogFrontend, wireChangelogFrontend, wireUsersFrontend } from '../wiring/frontend.ts';
import { resourceMessages, syncMessages } from '../wiring/messages.ts';
import { frontendPermissions, wirePermissionsFrontend } from '../wiring/permissions.ts';
import { runGenerator } from './run.ts';

export interface FrontendPieceSchema extends Partial<FrontendOptions> {
  /** Resource name, singular or plural (e.g. invoice). */
  name: string;
  /** Frontend app the pages go into (apps/<app>). */
  app?: string;
  /** Frontend lib (packages/frontend/<area>/<lib>) the code goes into; the route pages stay in the app. */
  lib?: string;
  /**
   * Area of a new lib (`lib` that doesn't exist yet): default the area of
   * the resource's backend (`resourceArea`), else sales.
   */
  area?: string;
  force?: boolean;
}

/**
 * Where the code goes: the lib given (created if missing, in `area`), else
 * where the resource already is (its data module), else the app.
 */
export function resolveTarget(changes: Changes, names: ResourceNames, options: { app?: string; lib?: string; area?: string }): FrontendTarget {
  const app = options.app ?? DEFAULT_FRONTEND_APP;
  const found = findFrontendTarget(changes, names, app);
  if (!options.lib) {
    return found ?? appTarget(app);
  }
  const lib = libName(options.lib);
  if (found?.kind === 'lib' && found.lib === lib) {
    return found;
  }
  if (found) {
    const where = found.kind === 'app' ? `apps/${app}` : found.root;
    throw new Error(`The frontend of "${names.p.kebab}" is in ${where} already: generate its parts there (leave out --lib).`);
  }
  const area = options.area ? checkArea(changes, options.area) : resourceArea(changes, names.p.kebab);
  return libTarget(changes, names, lib, { app, area });
}

/**
 * Generates frontend pieces of a resource (`FRONTEND_RESOURCE` for the
 * whole resource), plus the missing pieces they depend on, in apps/<app>
 * or in a lib (`lib`, or the one the resource is in already). The pages
 * are synced with the contract's fields, and their message keys added to
 * the catalogs (the app's, or the lib's for the resource's own texts).
 */
export function generateFrontendPieces(tree: Tree, options: FrontendPieceSchema, pieces: string[]) {
  return runGenerator(tree, options, (changes) => {
    const names = resourceNames(options.name);
    const app = options.app ?? DEFAULT_FRONTEND_APP;
    const target = resolveTarget(changes, names, options);
    const whole = pieces === FRONTEND_RESOURCE;
    const { lib: data } = dataFiles(names, target);
    if (whole && changes.exists(data) && !options.force) {
      throw new Error(`${data} already exists: the pages of "${names.p.kebab}" are there already.`);
    }
    const newLib = target.kind === 'lib' && !changes.exists(`${target.root}/package.json`);

    // A logged resource gets its history, if the frontend's changelog lib is there.
    const logged = pieces.some((piece) => piece !== 'nav') ? loggedFields(changes, names) : undefined;
    const changelog = logged && hasChangelogFrontend(changes) ? logged : undefined;
    // A resource with permissions gets its buttons in <Can>, where the app checks them.
    const can = frontendPermissions(changes, names, app);
    const ctx = { changes, names, app, target, options: frontendOptions(options), changelog, can };
    const dependencies = generatePieces(frontendPieces, pieces, ctx);
    // After the pieces: a new lib's package.json is theirs.
    if (changelog) {
      wireChangelogFrontend(changes, target);
    }
    if (can) {
      wirePermissionsFrontend(changes, target);
    }
    // The detail shows who created and updated the record with UserHoverCard.
    if ([...pieces, ...dependencies].includes('detail')) {
      wireUsersFrontend(changes, target);
    }
    const pages = [...pieces, ...dependencies].some((piece) => piece !== 'nav');
    syncMessages(changes, { frontend: pages ? resourceMessages(names).frontend : undefined, app });

    const typecheck = target.kind === 'lib' ? `@dafne/frontend-${target.lib} @dafne/${app}` : `@dafne/${app}`;
    return {
      dependencies: dependencies.map((piece) => `frontend-${piece}`),
      next: [
        ...(newLib ? ['pnpm install   # links the new package'] : []),
        ...(target.kind === 'lib' ? ['pnpm nx sync   # TypeScript project references of the lib'] : []),
        `pnpm dafne typecheck ${typecheck}   # also generates the PageProps types of new routes`,
      ],
    };
  });
}
