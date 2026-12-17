import type { Tree } from '@nx/devkit';
import { resourceNames } from '../../core/names.ts';
import { checkArea, contractAreaOf, DEFAULT_APP, DEFAULT_AREA, resourceArea } from '../../core/workspace.ts';
import { backendPieces } from '../../pieces/backend.ts';
import { resourceMessages, syncMessages } from '../../wiring/messages.ts';
import { runGenerator } from '../run.ts';

export interface ContractSchema {
  name: string;
  /** Its area (packages/contracts/src/<area>): default its backend's, else sales. An existing contract stays where it is. */
  area?: string;
  force?: boolean;
}

/**
 * A contract in packages/contracts/src/<area>/<plural>.ts (with its spec):
 * request schemas and response types, exported from the area's index.
 */
export default async function contractGenerator(tree: Tree, options: ContractSchema) {
  return runGenerator(tree, options, (changes) => {
    const names = resourceNames(options.name);
    const area = options.area ? checkArea(changes, options.area) : resourceArea(changes, names.p.kebab) ?? DEFAULT_AREA;
    const existing = contractAreaOf(changes, names.p.kebab);
    if (existing && existing !== area && options.area) {
      throw new Error(`The ${names.p.kebab} contract is in ${existing} already (packages/contracts/src/${existing}).`);
    }
    backendPieces.contract.generate({ changes, names, app: DEFAULT_APP, area });
    syncMessages(changes, { contracts: resourceMessages(names).contracts });
    return { next: ['pnpm nx test @dafne/contracts'] };
  });
}
