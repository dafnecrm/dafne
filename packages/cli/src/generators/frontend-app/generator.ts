import type { Tree } from '@nx/devkit';
import { casings, words } from '../../core/names.ts';
import { readTemplate, render, templateFiles } from '../../core/templates.ts';
import { appToRoot, FRONTEND_PORTS, frontendApp, nextFreePort } from '../../core/workspace.ts';
import { runGenerator } from '../run.ts';

export interface FrontendAppSchema {
  name: string;
  /** Port of `next dev`: the first free 4xxx port of the workspace when missing. */
  port?: number;
  /** The app's API, BACKEND_URL in .env.example. */
  backendUrl?: string;
  /** Its name in app_access, APP_NAME in .env.example: default the name without -web. */
  appName?: string;
  force?: boolean;
}

const TEMPLATES = 'frontend-app';
/** Templates stored without their leading dot. */
const DOTFILES = new Set(['gitignore', 'env.example']);

/**
 * A Next.js app in apps/<area>/<rest> (appDir: billing-web → apps/billing/web), set up like apps/sales/web (frontend libs,
 * next-intl in English and Italian, sidebar; signed-out users go to the
 * central sign-in, apps/auth/web, which also holds the account) but with no resources: their pages come from
 * `dafne g frontend-resource <name> --app <app>`. The name is used as it is.
 */
export default async function frontendAppGenerator(tree: Tree, options: FrontendAppSchema) {
  return runGenerator(tree, options, (changes) => {
    const parts = words(options.name);
    if (!parts.length || !/^[a-z]/.test(parts[0])) {
      throw new Error(`"${options.name}" must start with a letter.`);
    }
    const a = casings(parts);
    const dir = frontendApp(a.kebab);
    const port = options.port ?? nextFreePort(changes, FRONTEND_PORTS);
    const app = options.appName ?? a.kebab.replace(/-web$/, '');
    if (!/^[a-z][a-z0-9-]*$/.test(app)) {
      throw new Error(`"${app}" is not an app name (lowercase letters, digits and dashes).`);
    }
    const data = { a, port, app, dir, root: appToRoot(a.kebab), backendUrl: options.backendUrl ?? 'http://localhost:3001' };

    for (const file of templateFiles(TEMPLATES)) {
      if (!file.endsWith('.ejs')) {
        changes.create(`${dir}/${file}`, readTemplate(`${TEMPLATES}/${file}`));
        continue;
      }
      const path = file.slice(0, -'.ejs'.length);
      const target = DOTFILES.has(path) ? `.${path}` : path;
      changes.create(`${dir}/${target}`, render(`${TEMPLATES}/${path}`, data));
    }

    return {
      next: [
        'pnpm install   # installs the app and links it',
        `cp ${dir}/.env.example ${dir}/.env   # BACKEND_URL: the app's API; APP_NAME=${app}`,
        `It runs at http://${a.kebab}.dafne.localhost (next dev on port ${port}): in AUTH_ALLOWED_HOSTS of apps/auth/api`,
        `Only users with '${app}' in app_access get in: add ${app} to APPS of apps/auth/api, so admins can give it (a user created here gets it)`,
        `List it on the central sign-in's home and in the apps' user menus: ${app}=https://${a.kebab}.dafne.localhost in APP_URLS of apps/auth/web and of the other apps`,
        `pnpm dafne dev @dafne/auth-api @dafne/auth-web @dafne/${a.kebab}   # plus its API`,
        `pnpm dafne g frontend-resource <name> --app ${a.kebab}`,
      ],
    };
  });
}
