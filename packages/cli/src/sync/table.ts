import { Node, type ObjectLiteralExpression, SyntaxKind } from 'ts-morph';
import type { ResourceNames } from '../core/names.ts';
import { editSource } from '../wiring/ast.ts';

export type ColumnKind =
  | 'string'
  | 'text'
  | 'int'
  | 'float'
  | 'decimal'
  | 'boolean'
  | 'datetime'
  | 'date'
  | 'enum'
  | 'json'
  | 'unknown';

/** `@api` tags, written in a comment above the column. */
export const API_TAGS = [
  'internal', // never in the API
  'readonly', // in responses, not in the body
  'writeonly', // in the body only
  'detail', // in the detail response, not in the list
  'filter',
  'nofilter',
  'sort',
  'nosort',
  'input', // a child's position or key to its parent, sent in the body (the service sets it otherwise)
  'optional', // a NOT NULL column the body may leave out or blank: the service fills it (e.g. a default unit)
  'nosave', // in the body, but the service's insert and update don't write it: it saves it its own way (e.g. a state machine)
] as const;
export type ApiTag = (typeof API_TAGS)[number];

/** `@form` tags: the form input of a `text` column (plain textarea or rich text editor). */
export const FORM_INPUTS = [
  'plain', // a textarea (TextareaField), the default
  'editor', // a rich text editor (TextEditorField), saved as HTML
] as const;
export type FormInput = (typeof FORM_INPUTS)[number];

export interface Column {
  /** Property name, e.g. createdAt. */
  key: string;
  /** Drizzle builder, e.g. varchar. */
  builder: string;
  kind: ColumnKind;
  notNull: boolean;
  primaryKey: boolean;
  length?: number;
  enumValues?: string[];
  /** Dates (or bigints) read as strings. */
  stringMode: boolean;
  /** Filled by the database or Drizzle (defaultNow, $onUpdate, autoincrement…). */
  serverManaged: boolean;
  /** Has `.default(...)`: the body may leave it out. */
  hasDefault: boolean;
  /** The text passed to `.default(...)`, e.g. 1 or 'open'. */
  defaultValue?: string;
  references: boolean;
  /** The table variable a `.references(() => <table>.id)` points to. */
  referencesTable?: string;
  tags: Set<ApiTag>;
  /** From `@form editor|plain`; unset means plain. */
  formInput?: FormInput;
}

export interface TableInfo {
  /** The Drizzle table variable, e.g. activity. */
  variable: string;
  columns: Column[];
  /** Relation names of the table (createdBy, addresses…). */
  relations: string[];
  /** The table each relation points to, e.g. addresses → customerAddress. */
  relationTargets: Record<string, string>;
  warnings: string[];
}

/** drizzle-orm/pg-core builders. An enum is `text(name, { enum: [...] })`. */
const KINDS: Record<string, ColumnKind> = {
  varchar: 'string',
  char: 'string',
  uuid: 'string',
  time: 'string',
  text: 'text',
  integer: 'int',
  smallint: 'int',
  serial: 'int',
  smallserial: 'int',
  bigserial: 'int',
  bigint: 'int',
  real: 'float',
  doublePrecision: 'float',
  decimal: 'decimal',
  numeric: 'decimal',
  boolean: 'boolean',
  timestamp: 'datetime',
  date: 'date',
  json: 'json',
  jsonb: 'json',
};

/** A table declaration's callee: `pgTable` or `<schema>.table`. */
export const isTableCall = (callee: string) => /(?:Table|\.table)$/.test(callee);

const SERVER_MANAGED = new Set([
  'defaultNow',
  '$onUpdate',
  '$onUpdateFn',
  '$defaultFn',
  '$default',
  'defaultRandom',
  'autoincrement',
]);

/** Reads the columns of the resource's table (`<singular> = <area>Schema.table(...)`). */
export function readTable(path: string, source: string, { s }: ResourceNames): TableInfo {
  let info: TableInfo | undefined;
  editSource(path, source, (file) => {
    const declaration = file.getVariableDeclaration(s.camel);
    const call = declaration?.getInitializerIfKind(SyntaxKind.CallExpression);
    if (!call || !isTableCall(call.getExpression().getText())) {
      throw new Error(`No "export const ${s.camel} = <area>Schema.table(...)" found in ${path}.`);
    }
    const columnsArg = call.getArguments()[1];
    if (!columnsArg || !Node.isObjectLiteralExpression(columnsArg)) {
      throw new Error(`The columns of ${s.camel} in ${path} aren't an object literal.`);
    }

    const warnings: string[] = [];
    const columns: Column[] = [];
    for (const prop of columnsArg.getProperties()) {
      if (!Node.isPropertyAssignment(prop)) {
        warnings.push(`${path}: skipped "${prop.getText().slice(0, 40)}" (not a plain column).`);
        continue;
      }
      const column = readColumn(prop.getName(), prop.getInitializerOrThrow(), warnings, path);
      column.tags = readTags(prop, warnings, path);
      column.formInput = readFormInput(prop, column, warnings, path);
      columns.push(column);
    }
    const relations = readRelations(file, s.camel);
    info = { variable: s.camel, columns, relations: Object.keys(relations), relationTargets: relations, warnings };
  });
  return info!;
}

function readColumn(key: string, init: Node, warnings: string[], path: string): Column {
  const methods: string[] = [];
  let defaultValue: string | undefined;
  let referencesTable: string | undefined;
  let builder = '';
  let args: Node[] = [];
  let node: Node = init;
  for (;;) {
    if (!Node.isCallExpression(node)) {
      break;
    }
    const callee = node.getExpression();
    if (Node.isPropertyAccessExpression(callee)) {
      methods.push(callee.getName());
      if (callee.getName() === 'default') {
        defaultValue = node.getArguments()[0]?.getText();
      }
      if (callee.getName() === 'references') {
        referencesTable = /^\(\)\s*=>\s*(\w+)\.\w+$/.exec(node.getArguments()[0]?.getText() ?? '')?.[1];
      }
      node = callee.getExpression();
    } else {
      builder = callee.getText();
      args = node.getArguments();
      break;
    }
  }

  const column: Column = {
    key,
    builder,
    kind: KINDS[builder] ?? 'unknown',
    notNull: methods.includes('notNull') || methods.includes('primaryKey'),
    primaryKey: methods.includes('primaryKey'),
    stringMode: false,
    serverManaged: methods.some((m) => SERVER_MANAGED.has(m)) || builder === 'serial',
    hasDefault: methods.includes('default'),
    defaultValue,
    references: methods.includes('references'),
    referencesTable,
    tags: new Set(),
  };
  if (column.kind === 'unknown') {
    warnings.push(`${path}: "${key}" uses ${builder || 'an unknown builder'}, which the CLI doesn't map; it's left out of the contract.`);
  }

  for (const arg of args) {
    if (Node.isArrayLiteralExpression(arg)) {
      column.enumValues = arg
        .getElements()
        .filter(Node.isStringLiteral)
        .map((e) => e.getLiteralValue());
    }
    if (Node.isObjectLiteralExpression(arg)) {
      readConfig(column, arg, warnings, path);
    }
  }
  if (column.kind === 'enum' && !column.enumValues?.length) {
    warnings.push(`${path}: "${key}" is an enum without literal values; it's left out of the contract.`);
    column.kind = 'unknown';
  }
  if (builder === 'bigint' && !column.stringMode) {
    column.kind = 'int';
  }
  if (column.kind === 'string' && column.length === undefined && builder === 'varchar') {
    warnings.push(`${path}: "${key}" has no length; the contract uses 255.`);
  }
  return column;
}

function readConfig(column: Column, config: ObjectLiteralExpression, warnings: string[], path: string) {
  for (const prop of config.getProperties()) {
    if (!Node.isPropertyAssignment(prop)) {
      continue;
    }
    const name = prop.getName();
    const value = prop.getInitializer();
    if (name === 'length' && value && Node.isNumericLiteral(value)) {
      column.length = value.getLiteralValue();
    } else if (name === 'mode' && value && Node.isStringLiteral(value)) {
      column.stringMode = value.getLiteralValue() === 'string';
    } else if (name === 'enum' && value && Node.isArrayLiteralExpression(value)) {
      column.kind = 'enum';
      column.enumValues = value.getElements().filter(Node.isStringLiteral).map((e) => e.getLiteralValue());
    } else if (!['precision', 'scale', 'withTimezone'].includes(name)) {
      warnings.push(`${path}: "${column.key}" has an unknown option "${name}"${name === 'lenght' ? ' (did you mean "length"?)' : ''}.`);
    }
  }
}

const leadingComments = (prop: Node) =>
  prop
    .getLeadingCommentRanges()
    .map((range) => range.getText())
    .join('\n');

function readTags(prop: Node, warnings: string[], path: string): Set<ApiTag> {
  const tags = new Set<ApiTag>();
  const comments = leadingComments(prop);
  // Up to the next tag, so `@api detail @form editor` works.
  for (const match of comments.matchAll(/@api\b([^\n*@]*)/g)) {
    for (const word of match[1].trim().split(/[\s,]+/).filter(Boolean)) {
      if ((API_TAGS as readonly string[]).includes(word)) {
        tags.add(word as ApiTag);
      } else {
        warnings.push(`${path}: unknown tag "@api ${word}"; use ${API_TAGS.join(', ')}.`);
      }
    }
  }
  return tags;
}

function readFormInput(prop: Node, column: Column, warnings: string[], path: string): FormInput | undefined {
  let input: FormInput | undefined;
  for (const match of leadingComments(prop).matchAll(/@form\b([^\n*@]*)/g)) {
    for (const word of match[1].trim().split(/[\s,]+/).filter(Boolean)) {
      if ((FORM_INPUTS as readonly string[]).includes(word)) {
        input = word as FormInput;
      } else {
        warnings.push(`${path}: unknown tag "@form ${word}"; use ${FORM_INPUTS.join(', ')}.`);
      }
    }
  }
  if (input && column.kind !== 'text') {
    warnings.push(`${path}: "@form ${input}" on "${column.key}" is ignored: it's only for text columns.`);
  }
  return input;
}

/**
 * Relations under `<table>: { ... }` in the file's defineRelationsPart, with
 * the table each points to (`addresses: r.many.customerAddress(...)`).
 */
function readRelations(file: import('ts-morph').SourceFile, table: string): Record<string, string> {
  return relationsOf(file.getVariableDeclaration(`${table}Relations`), table);
}

function relationsOf(part: Node | undefined, table: string): Record<string, string> {
  if (!part) {
    return {};
  }
  for (const prop of part.getDescendantsOfKind(SyntaxKind.PropertyAssignment)) {
    const init = prop.getInitializer();
    if (prop.getName() === table && init && Node.isObjectLiteralExpression(init)) {
      return Object.fromEntries(
        init.getProperties().flatMap((p) =>
          Node.isPropertyAssignment(p)
            ? [[p.getName(), /\br\.(?:one|many)\.(\w+)\(/.exec(p.getInitializer()?.getText() ?? '')?.[1] ?? '']]
            : [],
        ),
      );
    }
  }
  return {};
}

/**
 * Relations another table file gives `table`: the reverse sides it holds
 * with its key (tasks.ts declares `activity: { tasks: ... }`).
 */
export function foreignRelations(path: string, source: string, table: string): Record<string, string> {
  let found: Record<string, string> = {};
  editSource(path, source, (file) => {
    for (const declaration of file.getVariableDeclarations()) {
      const call = declaration.getInitializerIfKind(SyntaxKind.CallExpression);
      if (call?.getExpression().getText() === 'defineRelationsPart') {
        found = { ...found, ...relationsOf(call, table) };
      }
    }
  });
  return found;
}

/** The tables a file declares: `export const <name> = <area>Schema.table(...)`. */
export function tablesIn(path: string, source: string): string[] {
  const names: string[] = [];
  editSource(path, source, (file) => {
    for (const declaration of file.getVariableDeclarations()) {
      const call = declaration.getInitializerIfKind(SyntaxKind.CallExpression);
      if (call && isTableCall(call.getExpression().getText())) {
        names.push(declaration.getName());
      }
    }
  });
  return names;
}
