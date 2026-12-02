import type { Tree } from '@nx/devkit';
import { resourceNames } from '../../core/names.ts';
import { databasePackage, DEFAULT_APP, DEFAULT_AREA, tableAreaOf } from '../../core/workspace.ts';
import { addStateMachine, fsmNames } from '../../wiring/fsm.ts';
import { resourceMessages, syncMessages } from '../../wiring/messages.ts';
import { runGenerator } from '../run.ts';

export interface BackendFsmSchema {
  name: string;
  /** The statuses, when the table has no status column yet (`a,b,c` or a list). */
  statuses?: string[] | string;
  /** The status a new record is born in (default the first). */
  initial?: string;
  app?: string;
  force?: boolean;
}

/**
 * Gives an existing resource a state machine (see wiring/fsm.ts): the
 * status column (unless the table has one) and the contract, the states
 * and the transition, the module, the service, the controller and the
 * packages. Run on a resource with a change log, it logs the status
 * changes too. Idempotent.
 */
export default async function backendFsmGenerator(tree: Tree, options: BackendFsmSchema) {
  return runGenerator(tree, options, async (changes) => {
    const names = resourceNames(options.name);
    const statuses = (Array.isArray(options.statuses) ? options.statuses : (options.statuses?.split(',') ?? []))
      .flatMap((value) => value.split(','))
      .map((value) => value.trim())
      .filter(Boolean);
    const { columnAdded } = await addStateMachine(changes, names, {
      statuses: statuses.length ? statuses : undefined,
      initial: options.initial,
      app: options.app ?? DEFAULT_APP,
      input: options.name,
    });
    syncMessages(changes, { contracts: resourceMessages(names).contracts });
    const f = fsmNames(names);
    return {
      next: [
        'pnpm install   # links @dafne/backend-fsm',
        'pnpm nx sync   # TypeScript project references',
        ...(columnAdded ? [`pnpm dafne db generate ${databasePackage(tableAreaOf(changes, names.p.kebab) ?? DEFAULT_AREA)} --name ${names.s.kebab}-status   # the status column`] : []),
        `Edit ${f.states}.ts: which status moves to which, with their guards and hooks`,
        `Who may change the status: a changeStatus permission (packages/contracts/src/permissions.ts) and @Can on POST :id/status`,
        `pnpm dafne sync frontend-resource ${names.s.kebab}   # the status in the pages`,
      ],
    };
  });
}
