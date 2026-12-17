import type { Tree } from '@nx/devkit';
import { pagesApps } from '../../core/frontend-target.ts';
import { resourceNames } from '../../core/names.ts';
import { logger } from '@nx/devkit';
import { DEFAULT_FRONTEND_APP } from '../../core/workspace.ts';
import { resourceBackendApp } from '../../pieces/backend.ts';
import { historyOfPages } from '../../sync/history.ts';
import { addChangelog, partitionTable } from '../../wiring/changelog.ts';
import { syncMessages } from '../../wiring/messages.ts';
import { runGenerator } from '../run.ts';

export interface BackendChangelogSchema {
  name: string;
  /** A partition of changelog.change of its own (a migration of @dafne/backend-database-changelog). */
  partition?: boolean;
  app?: string;
  force?: boolean;
}

/**
 * Turns on the change log of an existing resource (see wiring/changelog.ts):
 * the logged fields, the module's forFeature, GET :id/changes. With
 * `partition`, the migration of its own partition. Run again with
 * `partition` on a logged resource, it only adds the partition. When the
 * resource has pages already (in any frontend app, `pagesApps`, or a lib), they
 * get its history (`historyOfPages`).
 */
export default async function backendChangelogGenerator(tree: Tree, options: BackendChangelogSchema) {
  return runGenerator(tree, options, (changes) => {
    const names = resourceNames(options.name);
    const { migration } = addChangelog(changes, names, {
      partition: options.partition,
      // The app its lib is wired into, unless given.
      app: resourceBackendApp(changes, names, options.app),
      input: options.name,
    });
    const apps = pagesApps(changes, names);
    const history = (apps.length ? apps : [DEFAULT_FRONTEND_APP]).flatMap((app) => {
      const added = historyOfPages(changes, names, { app });
      if (added.length) {
        syncMessages(changes, { app });
      }
      return added;
    });
    for (const item of history) {
      logger.info(`+ ${item}`);
    }
    return {
      next: [
        'pnpm install   # links @dafne/backend-changelog',
        ...(history.length ? ['Check the history sheet: how each logged field shows (value, summary)'] : []),
        'pnpm nx sync   # TypeScript project references',
        ...(migration ? [`pnpm dafne db migrate   # creates changelog.${partitionTable(names)} (${migration})`] : []),
        `Check the logged fields in ${names.s.kebab}.changelog.ts (map: how a field is logged)`,
      ],
    };
  });
}
