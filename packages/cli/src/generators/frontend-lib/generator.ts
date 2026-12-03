import type { Tree } from '@nx/devkit';
import { libName } from '../../core/frontend-target.ts';
import { checkArea, DEFAULT_AREA, DEFAULT_FRONTEND_APP, frontendAreaOf, frontendLib, frontendPackage } from '../../core/workspace.ts';
import { createFrontendLib } from '../../wiring/frontend.ts';
import { runGenerator } from '../run.ts';

export interface FrontendLibSchema {
  name: string;
  /** Frontend app the lib is registered in (apps/<app>). */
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
 */
export default async function frontendLibGenerator(tree: Tree, options: FrontendLibSchema) {
  return runGenerator(tree, options, (changes) => {
    const lib = libName(options.name);
    const app = options.app ?? DEFAULT_FRONTEND_APP;
    const area = checkArea(changes, options.area ?? DEFAULT_AREA);
    const other = frontendAreaOf(changes, lib);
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
