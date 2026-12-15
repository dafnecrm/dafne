/*
 * Reading and updating a .env file while keeping its lines: comments,
 * blank lines, order and line endings stay as they are, and only the
 * values of the keys set change (`dafne setup`).
 */

const LINE = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=(.*)$/;

/**
 * A value as the apps read it (dotenv, Node's parseEnv): a quoted value is
 * what is inside its quotes, taken literally; an unquoted one ends at `#`.
 */
function parseValue(raw: string): string {
  const value = raw.trim();
  const quote = value[0];
  if (quote === '"' || quote === "'") {
    const end = value.indexOf(quote, 1);
    if (end > 0) {
      return value.slice(1, end);
    }
  }
  const comment = value.indexOf('#');
  return (comment === -1 ? value : value.slice(0, comment)).trim();
}

/** The uncommented `KEY=value` lines (split on the first `=`). */
export function readEnv(text: string): Record<string, string> {
  const values: Record<string, string> = {};
  for (const line of text.split(/\r?\n/)) {
    const match = LINE.exec(line);
    if (match) {
      values[match[1]] = parseValue(match[2]);
    }
  }
  return values;
}

/** Whether a value can be written so the apps read it back as it is: not with both kinds of quotes. */
export function canWriteEnvValue(value: string): boolean {
  return !value.includes("'") || !value.includes('"');
}

/**
 * The value as written: as it is, else in single quotes (taken literally
 * by dotenv and Node), else in double quotes when it holds a `'`.
 */
export function formatEnvValue(value: string): string {
  if (!/[\s#"']/.test(value)) {
    return value;
  }
  if (!value.includes("'")) {
    return `'${value}'`;
  }
  if (!value.includes('"')) {
    return `"${value}"`;
  }
  throw new Error('A .env value cannot hold both \' and ".');
}

/**
 * Sets each key: the value of its uncommented line is replaced, or
 * `KEY=value` is appended when there is none. Every other line stays.
 */
export function setEnv(text: string, values: Record<string, string>): string {
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const lines = text.split(/\r?\n/);
  const pending = new Map(Object.entries(values));
  for (let i = 0; i < lines.length; i++) {
    const match = LINE.exec(lines[i]);
    if (match && pending.has(match[1])) {
      lines[i] = `${match[1]}=${formatEnvValue(pending.get(match[1]) ?? '')}`;
      pending.delete(match[1]);
    }
  }
  let result = lines.join(eol);
  if (pending.size) {
    if (result.length && !result.endsWith(eol)) {
      result += eol;
    }
    for (const [key, value] of pending) {
      result += `${key}=${formatEnvValue(value)}${eol}`;
    }
  }
  return result;
}
