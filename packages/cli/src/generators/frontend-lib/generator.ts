import type { Tree } from '@nx/devkit';
import { libName } from '../../core/frontend-target.ts';
import { checkArea, DEFAULT_AREA, DEFAULT_FRONTEND_APP, frontendApp, frontendAreaOf, frontendLib, frontendPackage } from '../../core/workspace.ts';
import { createFrontendLib, wireExistingFrontendLib } from '../../wiring/frontend.ts';
import { runGenerator } from '../run.ts';

export interface FrontendLibSchema {
  name: string;
  /** Frontend app the lib is registered in (apps/<area>/<app>). */
  app?: string;
  /** Its area (packages/frontend/<area>, tag `area:<area>`), default sales. */
  area?: string;
  force?: boolean;
}

/**
 * An empty frontend lib, `@dafne/frontend-<name>` in
 * packages/frontend/<area>/<name> (TypeScript sources, compiled by Next),
 * registered in a frontend app. The name is used as it is (not pluralized).
 * Package names are unique, so a name taken in another area is refused.
 * An existing lib (without `force`) is only wired into the app, with its
 * texts and the frontend libs it depends on (`wireExistingFrontendLib`).
 */
export default async function frontendLibGenerator(tree: Tree, options: FrontendLibSchema) {
  return runGenerator(tree, options, (changes) => {
    const lib = libName(options.name);
    const app = options.app ?? DEFAULT_FRONTEND_APP;
    const existing = frontendAreaOf(changes, lib);
    if (existing && !options.force && (!options.area || options.area === existing)) {
      if (!changes.exists(`${frontendApp(app)}/next.config.ts`)) {
        throw new Error(`${frontendApp(app)} isn't a frontend app (no next.config.ts).`);
      }
      const wired = wireExistingFrontendLib(changes, lib, app);
      return {
        next: [
          `${wired.join(', ')} wired into ${frontendApp(app)}: its pages still come from you (or dafne g frontend-resource … --lib ${lib} --app ${app})`,
          'pnpm install   # links the packages into the app',
          'pnpm nx sync   # TypeScript project references',
          `pnpm dafne typecheck @dafne/${app}`,
        ],
      };
    }
    const area = checkArea(changes, options.area ?? DEFAULT_AREA);
    const other = existing;
    if (other && other !== area && !options.force) {
      throw new Error(`${frontendLib(lib, other)} exists already: ${frontendPackage(lib)} can't be in another area too.`);
    }
    createFrontendLib(changes, lib, app, area);
    return {
      next: [
        'pnpm install   # links the new package',
        'pnpm nx sync   # TypeScript project references',
        `pnpm dafne typecheck ${frontendPackage(lib)} @dafne/${app}`,
      ],
    };
  });
}
