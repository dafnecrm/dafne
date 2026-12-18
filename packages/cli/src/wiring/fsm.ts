import { Node, SyntaxKind, type ObjectLiteralExpression, type SourceFile } from 'ts-morph';
import type { Changes } from '../core/changes.ts';
import type { ResourceNames } from '../core/names.ts';
import { render } from '../core/templates.ts';
import { posix } from 'node:path';
import { appToRoot, backendApp, backendLib, backendPackage, DEFAULT_APP, DEFAULT_AREA, libPath, PLATFORM_AREA, tableAreaOf } from '../core/workspace.ts';
import { addField } from '../fields/operations.ts';
import { toSpec } from '../fields/parse.ts';
import { contractFile, tableFile } from '../pieces/backend.ts';
import { syncOne } from '../sync/resource.ts';
import { readTable, type Column } from '../sync/table.ts';
import { arrayProperty, decoratorObject, editSource, ensureArrayElement, ensureNamedImport, insertImportLine } from './ast.ts';
import { ensureDependency, ensureExportStar, ensureReference } from './backend.ts';
import { changelogNames, resourceDir } from './changelog.ts';

/* A resource's state machine: @dafne/backend-fsm wired into its module, service and controller. */

export const FSM_LIB = 'fsm';
const FSM_DIR = backendLib(FSM_LIB, PLATFORM_AREA);
const FSM_PACKAGE = backendPackage(FSM_LIB);
// Not CHANGELOG_LIB of changelog.ts: the two modules import each other.
const CHANGELOG_PACKAGE = backendPackage('changelog');

/** `import type { name }` when the module isn't imported yet, else the name added to its import. */
function ensureTypeImport(file: SourceFile, module: string, name: string) {
  if (file.getImportDeclaration(module)) {
    ensureNamedImport(file, module, name, { typeOnly: true });
  } else {
    insertImportLine(file, `type { ${name} }`, module);
  }
}

/** The names of a resource's state machine. */
export const fsmNames = ({ s }: ResourceNames) => ({
  states: `${s.kebab}.states`,
  transition: `${s.kebab}.transition`,
  machine: `${s.constant}_STATE_MACHINE`,
  config: `${s.constant}_STATES`,
  transitionClass: `${s.pascal}Transition`,
  status: `${s.pascal}Status`,
  bodySchema: `${s.camel}StatusBodySchema`,
  body: `${s.pascal}StatusBody`,
  changeMethod: `change${s.pascal}Status`,
  changelogHook: `${s.pascal}StatusChangelog`,
});

export interface FsmOptions {
  /** The statuses, when the table has no `status` column yet. */
  statuses?: string[];
  /** The status a record is born in (default the first). */
  initial?: string;
  app?: string;
  input?: string;
}

export interface FsmResult {
  /** The status column was added to the table (it needs a migration). */
  columnAdded: boolean;
  statuses: string[];
}

/**
 * Gives a resource a state machine (idempotent): a `status` column (an
 * enum, `@api nosave`: written by the machine only) and the contract
 * synced with it, `<S>StatusBodySchema` and `nextStatuses` in the detail;
 * `<singular>.states.ts` (each status moves to the next, the last is
 * final: edit them) and `<singular>.transition.ts`; the module's
 * `FsmModule.forFeature`; the service's machine, its `get` with
 * `nextStatuses`, the status of a create or update moved through it,
 * `change<S>Status` and `nextStatuses`; the controller's `POST
 * :id/status` and `POST next-statuses`; a logged resource also logs the
 * status changes (`changelogTransitionHook`); the packages.
 */
export async function addStateMachine(changes: Changes, names: ResourceNames, options: FsmOptions = {}): Promise<FsmResult> {
  const { dir, lib, nested } = resourceDir(changes, names, options.input ?? names.p.kebab);
  const { p } = names;
  const f = fsmNames(names);

  const { statuses, columnAdded } = await ensureStatusColumn(changes, names, options);
  wireContract(changes, names);

  const servicePath = `${dir}/${p.kebab}.service.ts`;
  const idType = serviceIdType(changes, servicePath);
  const statesPath = `${dir}/${f.states}.ts`;
  if (!changes.exists(statesPath)) {
    changes.create(statesPath, render('backend/states.ts', { ...names, idType, transitions: chain(statuses) }));
  }
  const transitionPath = `${dir}/${f.transition}.ts`;
  if (!changes.exists(transitionPath)) {
    changes.create(transitionPath, render('backend/transition.ts', { ...names, idType, area: tableAreaOf(changes, p.kebab) ?? DEFAULT_AREA }));
  }

  const modulePath = `${dir}/${p.kebab}.module.ts`;
  wireModule(changes, modulePath, names, idType);
  if ((changes.read(modulePath) ?? '').includes('ChangelogModule.forFeature')) {
    wireStatusChangelog(changes, dir, names);
  }
  wireService(changes, servicePath, names, idType);
  wireServiceSpec(changes, `${dir}/${p.kebab}.service.spec.ts`, names);
  wireController(changes, `${dir}/${p.kebab}.controller.ts`, names);

  const src = `${libPath(changes, lib)}/src`;
  changes.update(`${src}/index.ts`, (source) => ensureExportStar(source, nested ? `./${p.kebab}/${f.states}.js` : `./${f.states}.js`));
  wireFsmLib(changes, lib, options.app ?? DEFAULT_APP);
  return { columnAdded, statuses };
}

/** Each status moves to the next one; the last is final. Keys quoted when they aren't identifiers. */
function chain(statuses: string[]): [string, string[]][] {
  const key = (value: string) => (/^[A-Za-z_$][\w$]*$/.test(value) ? value : `'${value}'`);
  return statuses.slice(0, -1).map((from, index) => [key(from), [key(statuses[index + 1])]]);
}

/** The resource's `status` column, if its table has one. */
function statusColumn(changes: Changes, names: ResourceNames): Column | undefined {
  const path = tableFile(changes, names);
  const source = changes.read(path);
  if (!source) {
    throw new Error(`${path} not found: no table for ${names.p.kebab}.`);
  }
  return readTable(path, source, names).columns.find((column) => column.key === 'status');
}

/**
 * The `status` column (named so): kept when the table has one (an enum,
 * NOT NULL: a nullable one is refused, the machine's code needs a status
 * on every record), else added (NOT NULL, default the initial status,
 * `@api nosave`); then the contract and the service are synced with the
 * table.
 */
async function ensureStatusColumn(changes: Changes, names: ResourceNames, options: FsmOptions) {
  const existing = statusColumn(changes, names);
  if (existing) {
    if (!existing.enumValues?.length) {
      throw new Error(`${tableFile(changes, names)}: "status" isn't an enum (text('status', { enum: [...] })): the state machine needs its values.`);
    }
    if (!existing.notNull) {
      throw new Error(
        `${tableFile(changes, names)}: status is nullable, but the state machine needs a status on every record: make it .notNull().default('${existing.enumValues[0]}'), then dafne sync contract ${names.p.kebab}, and run this again (then generate the migration).`,
      );
    }
    if (options.statuses?.length && options.statuses.join() !== existing.enumValues.join()) {
      changes.warn(
        `${tableFile(changes, names)} has a status column already (${existing.enumValues.join(', ')}): its values are kept, not ${options.statuses.join(', ')}.`,
      );
    }
    if (!existing.tags.has('nosave')) {
      changes.warn(
        `${tableFile(changes, names)}: status has no @api nosave, so the service's insert and update write it, past the state machine. Add the tag to its comment, then dafne sync contract ${names.p.kebab}.`,
      );
    }
    // The column may predate the contract's last sync.
    if (!new RegExp(`\\b${names.s.constant}_STATUSES\\b`).test(changes.read(contractFile(changes, names)) ?? '')) {
      await syncContract(changes, names);
    }
    return { statuses: existing.enumValues, columnAdded: false };
  }

  const statuses = [...new Set(options.statuses ?? [])];
  if (statuses.length < 2) {
    throw new Error(`${names.p.kebab} has no status column: give its statuses, at least two (--statuses draft,open,closed).`);
  }
  for (const status of statuses) {
    if (!/^[a-z][a-zA-Z0-9_-]*$/.test(status)) {
      throw new Error(`"${status}" isn't a valid status: lowercase letters, digits, - and _.`);
    }
  }
  const initial = options.initial ?? statuses[0];
  if (!statuses.includes(initial)) {
    throw new Error(`The initial status "${initial}" isn't one of ${statuses.join(', ')}.`);
  }
  const spec = toSpec('status', 'enum', { values: statuses.join(','), required: true, default: initial, api: 'nosave' });
  for (const note of addField(changes, names.p.kebab, spec).notes) {
    changes.warn(note);
  }
  await syncContract(changes, names);
  return { statuses, columnAdded: true };
}

/** The contract and the service in line with the table (`dafne sync contract`). */
async function syncContract(changes: Changes, names: ResourceNames) {
  const report = await syncOne(changes, names.p.kebab);
  for (const warning of report.warnings) {
    changes.warn(warning);
  }
}

/** `<s>StatusBodySchema` after the status values, and `nextStatuses` in the detail. */
function wireContract(changes: Changes, names: ResourceNames) {
  const path = contractFile(changes, names);
  const f = fsmNames(names);
  const values = `${names.s.constant}_STATUSES`;
  changes.update(path, (source) =>
    editSource(path, source, (file) => {
      if (!file.getVariableDeclaration(f.bodySchema)) {
        const type = file.getTypeAlias(f.status);
        if (!type || !file.getVariableDeclaration(values)) {
          throw new Error(`${path}: no ${values} and ${f.status}: sync the contract first (dafne sync contract ${names.p.kebab}).`);
        }
        file.insertText(
          type.getEnd(),
          [
            '',
            '',
            `/** Body of POST /${names.p.kebab}/:id/status: the status to move the ${names.s.lower} to. */`,
            `export const ${f.bodySchema} = z.strictObject({`,
            `  status: z.enum(${values}, { error: msg('${names.p.camel}.status.required') }),`,
            '});',
            `export type ${f.body} = z.output<typeof ${f.bodySchema}>;`,
          ].join('\n'),
        );
      }
      const detail = file.getInterface(`${names.s.pascal}Detail`);
      if (!detail) {
        changes.warn(`${path}: no ${names.s.pascal}Detail: add nextStatuses: ${f.status}[] to it by hand.`);
        return;
      }
      if (!detail.getProperty('nextStatuses')) {
        const close = detail.getEnd() - 1;
        file.insertText(
          close,
          [
            '  /**',
            `   * The statuses it can move to now (see ${f.config}), its guards`,
            '   * may still refuse one. Empty when its status is final.',
            '   */',
            `  nextStatuses: ${f.status}[];`,
            '',
          ].join('\n'),
        );
      }
    }),
  );
}

/** The id type of the service's `get(id: …)`. */
function serviceIdType(changes: Changes, path: string): string {
  const source = changes.read(path);
  const match = source && /\basync get\(\s*id:\s*([\w.]+)/.exec(source);
  if (!match) {
    throw new Error(`${path}: no get(id) method, so the id's type is unknown.`);
  }
  return match[1];
}

/** The `FsmModule.forFeature(...)` call of the module, if any. */
function forFeatureCall(file: SourceFile) {
  return file
    .getDescendantsOfKind(SyntaxKind.CallExpression)
    .find((call) => call.getExpression().getText() === 'FsmModule.forFeature');
}

/** `FsmModule.forFeature<Status, Id>({ name, transition, states })` in the module's imports. */
function wireModule(changes: Changes, path: string, names: ResourceNames, idType: string) {
  const f = fsmNames(names);
  changes.update(path, (source) =>
    editSource(path, source, (file) => {
      if (forFeatureCall(file)) {
        return;
      }
      ensureNamedImport(file, FSM_PACKAGE, 'FsmModule');
      ensureTypeImport(file, '@dafne/contracts', f.status);
      ensureNamedImport(file, `./${f.states}.js`, f.machine);
      ensureNamedImport(file, `./${f.states}.js`, f.config);
      ensureNamedImport(file, `./${f.transition}.js`, f.transitionClass);
      const options = () => decoratorObject(file, 'Module');
      ensureArrayElement(
        file,
        arrayProperty(file, options, 'imports'),
        `FsmModule.forFeature<${f.status}, ${idType}>({ name: ${f.machine}, transition: ${f.transitionClass}, states: ${f.config} })`,
      );
    }),
  );
}

/**
 * A logged resource with a state machine logs its status changes:
 * `<S>StatusChangelog` (`changelogTransitionHook`) in `<singular>.changelog.ts`,
 * in the post hooks of the module's `FsmModule.forFeature`, with
 * `imports: [ChangelogModule]`; `status` leaves the logged fields (the
 * machine logs it, once per change). Idempotent.
 */
export function wireStatusChangelog(changes: Changes, dir: string, names: ResourceNames) {
  const c = changelogNames(names);
  const f = fsmNames(names);
  const changelogPath = `${dir}/${c.file}.ts`;
  const modulePath = `${dir}/${names.p.kebab}.module.ts`;
  if (!changes.exists(changelogPath)) {
    changes.warn(`${changelogPath} not found: log the status changes by hand (changelogTransitionHook).`);
    return;
  }
  changes.update(changelogPath, (source) =>
    editSource(changelogPath, source, (file) => {
      const fields = file.getVariableDeclaration(c.options)?.getInitializer();
      const list = fields && Node.isObjectLiteralExpression(fields) ? fields.getProperty('fields') : undefined;
      const array = list && Node.isPropertyAssignment(list) ? list.getInitializerIfKind(SyntaxKind.ArrayLiteralExpression) : undefined;
      const status = array?.getElements().find((e) => /^['"`]status['"`]$/.test(e.getText()));
      if (array && status) {
        const elements = array.getElements();
        const kept = elements.filter((e) => e !== status).map((e) => e.getText());
        file.replaceText([array.getStart(), array.getEnd()], `[${kept.join(', ')}]`);
      }
      if (file.getVariableDeclaration(f.changelogHook)) {
        return;
      }
      ensureNamedImport(file, CHANGELOG_PACKAGE, 'changelogTransitionHook');
      file.insertText(
        file.getEnd(),
        `${file.getFullText().endsWith('\n') ? '' : '\n'}\n/** Logs the status changes of ${names.p.lower} (a hook of every transition). */\nexport const ${f.changelogHook} = changelogTransitionHook(${c.resource});\n`,
      );
    }),
  );
  changes.update(modulePath, (source) =>
    editSource(modulePath, source, (file) => {
      if (!forFeatureCall(file)) {
        return;
      }
      const object = (): ObjectLiteralExpression => {
        const arg = forFeatureCall(file)!.getArguments()[0];
        if (!arg || !Node.isObjectLiteralExpression(arg)) {
          throw new Error(`${modulePath}: FsmModule.forFeature takes no object literal.`);
        }
        return arg;
      };
      const post = object().getProperty('post');
      if (post && post.getText().includes(f.changelogHook)) {
        return;
      }
      ensureNamedImport(file, `./${c.file}.js`, f.changelogHook);
      ensureNamedImport(file, CHANGELOG_PACKAGE, 'ChangelogModule');
      ensureArrayElement(file, arrayProperty(file, object, 'imports'), 'ChangelogModule');
      ensureArrayElement(file, arrayProperty(file, object, 'post'), f.changelogHook);
    }),
  );
}

/** The service class (the one decorated with @Injectable). */
function serviceClass(file: SourceFile, path: string) {
  const cls = file.getClasses().find((k) => k.getDecorator('Injectable'));
  if (!cls) {
    throw new Error(`${path}: no @Injectable class.`);
  }
  return cls;
}

/** Leading whitespace of the line holding `pos`. */
function indentAt(text: string, pos: number) {
  const start = text.lastIndexOf('\n', pos - 1) + 1;
  return /^[ \t]*/.exec(text.slice(start))![0];
}

/** Inserts `lines` before the last `return` of a method's callback or body, matching it. */
function insertBefore(file: SourceFile, at: Node, lines: string[]) {
  const indent = indentAt(file.getFullText(), at.getStart());
  file.insertText(at.getStart(), `${lines.map((line, i) => (i === 0 ? line : `${indent}${line}`)).join('\n')}\n${indent}`);
}

/**
 * The machine in the service: injected (`@InjectStateMachine`), `get`
 * answers `nextStatuses`, `create` and `update` move a `status` of the
 * body through it in their transaction, `change<S>Status` and
 * `nextStatuses`. Each step skipped when done; warned when the code isn't
 * the template's.
 */
function wireService(changes: Changes, path: string, names: ResourceNames, idType: string) {
  const f = fsmNames(names);
  const { s } = names;
  changes.update(path, (source) =>
    editSource(path, source, (file) => {
      // Methods first (at the end of the class), then the bodies, then the constructor.
      if (!serviceClass(file, path).getMethod('nextStatuses')) {
        const cls = serviceClass(file, path);
        const indent = indentAt(file.getFullText(), cls.getMembers()[0]?.getStart() ?? cls.getStart()) || '  ';
        const inner = `${indent}  `;
        file.insertText(
          cls.getEnd() - 1,
          [
            '',
            `${indent}/**`,
            `${indent} * Moves ${s.a} to \`status\` through its state machine; \`user\` is`,
            `${indent} * who asks. Throws 404 if it doesn't exist or is deleted, 400 if the`,
            `${indent} * status can't follow the current one, 403 if a guard says no.`,
            `${indent} */`,
            `${indent}async ${f.changeMethod}(id: ${idType}, status: ${f.status}, user: SessionUser): Promise<${s.pascal}Detail> {`,
            `${inner}await this.stateMachine.transition(id, status, { user });`,
            `${inner}return this.get(id);`,
            `${indent}}`,
            '',
            `${indent}/** The statuses ${s.a} in \`status\` can move to (see ${f.config}). */`,
            `${indent}nextStatuses(status: ${f.status}): ${f.status}[] {`,
            `${inner}return this.stateMachine.nextStatuses(status);`,
            `${indent}}`,
            '',
          ].join('\n'),
        );
      }

      const get = serviceClass(file, path).getMethod('get');
      if (get && !get.getText().includes('nextStatuses')) {
        const ret = get.getDescendantsOfKind(SyntaxKind.ReturnStatement).find((r) => r.getText() === 'return found;');
        if (ret) {
          ret.replaceWithText('return { ...found, nextStatuses: this.nextStatuses(found.status) };');
        } else {
          changes.warn(`${path}: get() doesn't end with "return found;": add nextStatuses: this.nextStatuses(<record>.status) to what it returns.`);
        }
      }

      const create = serviceClass(file, path).getMethod('create');
      if (create && !create.getText().includes('stateMachine.transition')) {
        const ret = create.getDescendantsOfKind(SyntaxKind.ReturnStatement).find((r) => r.getText() === 'return id;');
        if (ret) {
          insertBefore(file, ret, [
            '// Born in its initial status: another one is a status change.',
            'if (body.status) {',
            '  await this.stateMachine.transition(id, body.status, { tx, user: actor });',
            '}',
          ]);
        } else {
          changes.warn(`${path}: create() has no "return id;": move body.status through this.stateMachine.transition by hand.`);
        }
      }

      const update = serviceClass(file, path).getMethod('update');
      if (update && !update.getText().includes('stateMachine.transition')) {
        const check = update
          .getDescendantsOfKind(SyntaxKind.IfStatement)
          .find((st) => st.getExpression().getText() === 'result.rowCount === 0');
        if (check) {
          const indent = indentAt(file.getFullText(), check.getStart());
          file.insertText(
            check.getEnd(),
            [
              '',
              `${indent}// A status that changes moves through the state machine, in the same transaction.`,
              `${indent}if (body.status) {`,
              `${indent}  await this.stateMachine.transition(id, body.status, { tx, user: actor });`,
              `${indent}}`,
            ].join('\n'),
          );
        } else {
          changes.warn(`${path}: update() has no "if (result.rowCount === 0)": move body.status through this.stateMachine.transition by hand.`);
        }
      }

      const ctor = serviceClass(file, path).getConstructors()[0];
      if (!ctor) {
        throw new Error(`${path}: the service has no constructor.`);
      }
      if (!ctor.getParameters().some((prm) => prm.getName() === 'stateMachine')) {
        const db = ctor.getParameters()[0];
        if (!db) {
          throw new Error(`${path}: the service's constructor takes no database.`);
        }
        const indent = indentAt(file.getFullText(), db.getStart());
        const next = file.getFullText().slice(db.getEnd()).match(/^\s*,/)?.[0].length ?? 0;
        file.insertText(
          db.getEnd() + next,
          `${next ? '' : ','}\n${indent}@InjectStateMachine(${f.machine})\n${indent}private readonly stateMachine: StateMachine<${f.status}, ${idType}>,`,
        );
      }

      ensureNamedImport(file, FSM_PACKAGE, 'InjectStateMachine');
      ensureNamedImport(file, FSM_PACKAGE, 'StateMachine', { typeOnly: true });
      ensureNamedImport(file, '@dafne/contracts', f.status, { typeOnly: true });
      ensureTypeImport(file, '@dafne/backend-session', 'SessionUser');
      ensureNamedImport(file, `./${f.states}.js`, f.machine);
    }),
  );
}

/**
 * The service spec provides a stand-in machine (no transition, no next
 * status) and expects `get` to answer `nextStatuses`.
 */
function wireServiceSpec(changes: Changes, path: string, names: ResourceNames) {
  if (!changes.exists(path)) {
    return;
  }
  const f = fsmNames(names);
  const token = `getStateMachineToken(${f.machine})`;
  if (changes.read(path)!.includes(token)) {
    return;
  }
  changes.update(path, (source) =>
    editSource(path, source, (file) => {
      const providers = file
        .getDescendantsOfKind(SyntaxKind.PropertyAssignment)
        .find((prop) => prop.getName() === 'providers')
        ?.getInitializerIfKind(SyntaxKind.ArrayLiteralExpression);
      if (!providers) {
        changes.warn(`${path}: no providers: [...] to give the service its state machine.`);
        return;
      }
      ensureArrayElement(file, providers, `{ provide: ${token}, useValue: stateMachine }`);
      // Before the edits above in the text: the declarations and the mocks' answers.
      const reset = file.getDescendantsOfKind(SyntaxKind.ExpressionStatement).find((st) => st.getText() === 'vi.resetAllMocks();');
      if (reset) {
        const indent = indentAt(file.getFullText(), reset.getStart());
        file.insertText(reset.getEnd(), `\n${indent}stateMachine.nextStatuses.mockReturnValue([]);`);
      }
      const describe = file.getDescendantsOfKind(SyntaxKind.VariableStatement).find((st) => st.getText().startsWith('let service'));
      if (describe) {
        const indent = indentAt(file.getFullText(), describe.getStart());
        file.insertText(
          describe.getEnd(),
          `\n${indent}// The state machine: no transition runs, no status follows.\n${indent}const stateMachine = { transition: vi.fn(), nextStatuses: vi.fn() };`,
        );
      } else {
        changes.warn(`${path}: no "let service" to declare the stand-in state machine after.`);
      }
      ensureNamedImport(file, FSM_PACKAGE, 'getStateMachineToken');
      ensureNamedImport(file, `./${f.states}.js`, f.machine);
    }).replaceAll('.resolves.toBe(found)', '.resolves.toEqual({ ...found, nextStatuses: [] })'),
  );
}

/** The controller class (the one decorated with @Controller). */
function controllerClass(file: SourceFile, path: string) {
  const cls = file.getClasses().find((k) => k.getDecorator('Controller'));
  if (!cls) {
    throw new Error(`${path}: no @Controller class.`);
  }
  return cls;
}

/** `POST :id/status` and `POST next-statuses`, at the end of the controller. Skipped when it has `nextStatuses`. */
function wireController(changes: Changes, path: string, names: ResourceNames) {
  if (!changes.exists(path)) {
    changes.warn(`${path} not found: no POST :id/status route.`);
    return;
  }
  const f = fsmNames(names);
  const { s, p } = names;
  changes.update(path, (source) =>
    editSource(path, source, (file) => {
      if (controllerClass(file, path).getMethod('nextStatuses')) {
        return;
      }
      const service = `${p.pascal}Service`;
      const param = controllerClass(file, path)
        .getConstructors()[0]
        ?.getParameters()
        .find((prm) => prm.getTypeNode()?.getText() === service);
      const idParam = controllerClass(file, path).getMethod('get')?.getParameters()[0];
      if (!param || !idParam) {
        throw new Error(`${path}: no ${service} in the constructor, or no get(id) to copy the id's pipe from.`);
      }
      const serviceProp = param.getName();
      const cls = controllerClass(file, path);
      const indent = indentAt(file.getFullText(), cls.getMethod('get')!.getStart());
      const inner = `${indent}  `;
      file.insertText(
        cls.getEnd() - 1,
        [
          '',
          `${indent}/** Moves the ${s.lower} to another status (see ${f.config}). */`,
          `${indent}@Post(':id/status')`,
          `${indent}@HttpCode(HttpStatus.OK)`,
          `${indent}${f.changeMethod}(`,
          `${inner}${idParam.getText()},`,
          `${inner}@Body(new ZodValidationPipe(${f.bodySchema})) body: ${f.body},`,
          `${inner}@Session() session: UserSession,`,
          `${indent}): Promise<${s.pascal}Detail> {`,
          `${inner}return this.${serviceProp}.${f.changeMethod}(id, body.status, session.user);`,
          `${indent}}`,
          '',
          `${indent}/** The statuses ${s.a} in the body's \`status\` can move to (see ${f.config}). */`,
          `${indent}@Post('next-statuses')`,
          `${indent}@HttpCode(HttpStatus.OK)`,
          `${indent}nextStatuses(@Body(new ZodValidationPipe(${f.bodySchema})) body: ${f.body}): ${f.status}[] {`,
          `${inner}return this.${serviceProp}.nextStatuses(body.status);`,
          `${indent}}`,
          '',
        ].join('\n'),
      );
      for (const name of ['Body', 'HttpCode', 'HttpStatus', 'Post']) {
        ensureNamedImport(file, '@nestjs/common', name);
      }
      ensureNamedImport(file, '@dafne/backend-common', 'ZodValidationPipe');
      ensureNamedImport(file, '@dafne/backend-session', 'Session');
      ensureTypeImport(file, '@dafne/backend-session', 'UserSession');
      ensureNamedImport(file, '@dafne/contracts', f.bodySchema);
      ensureNamedImport(file, '@dafne/contracts', f.body, { typeOnly: true });
      ensureNamedImport(file, '@dafne/contracts', f.status, { typeOnly: true });
      ensureNamedImport(file, '@dafne/contracts', `${s.pascal}Detail`, { typeOnly: true });
    }),
  );
}

/**
 * The lib depends on @dafne/backend-fsm (and references it); the app too,
 * with its npm dependencies (rspack loads them from the app).
 */
function wireFsmLib(changes: Changes, lib: string, app: string) {
  const libDir = libPath(changes, lib);
  ensureDependency(changes, `${libDir}/package.json`, FSM_PACKAGE, 'workspace:*');
  if (changes.exists(`${libDir}/tsconfig.json`)) {
    ensureReference(changes, `${libDir}/tsconfig.json`, posix.relative(libDir, FSM_DIR));
  }
  const appDir = backendApp(app);
  if (!changes.exists(`${appDir}/package.json`)) {
    changes.warn(`${appDir}/package.json not found: add ${FSM_PACKAGE} to the app by hand.`);
    return;
  }
  const fsmJson = changes.read(`${FSM_DIR}/package.json`);
  const deps = fsmJson ? ((JSON.parse(fsmJson) as { dependencies?: Record<string, string> }).dependencies ?? {}) : {};
  for (const [dep, version] of Object.entries({ [FSM_PACKAGE]: 'workspace:*', ...deps })) {
    ensureDependency(changes, `${appDir}/package.json`, dep, version);
  }
  for (const tsconfig of ['tsconfig.json', 'tsconfig.build.json']) {
    if (changes.exists(`${appDir}/${tsconfig}`)) {
      ensureReference(changes, `${appDir}/${tsconfig}`, `${appToRoot(app)}${FSM_DIR}`);
    }
  }
  ensureReference(changes, 'tsconfig.json', `./${FSM_DIR}`);
}
