/*
 * Reading and updating a .env file while keeping its lines: comments,
 * blank lines, order and line endings stay as they are, and only the
 * values of the keys set change (`dafne setup`).
 */

const LINE = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=(.*)$/;

/** A value as read: surrounding quotes removed, `\"` and `\\` unescaped in double quotes. */
function parseValue(raw: string): string {
  const value = raw.trim();
  if (value.length >= 2 && value.startsWith('"') && value.endsWith('"')) {
    return value.slice(1, -1).replace(/\\(["\\])/g, '$1');
  }
  if (value.length >= 2 && value.startsWith("'") && value.endsWith("'")) {
    return value.slice(1, -1);
  }
  return value;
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

/** The value as written: in double quotes when it has a space, `#` or a quote. */
export function formatEnvValue(value: string): string {
  if (!/[\s#"']/.test(value)) {
    return value;
  }
  return `"${value.replace(/(["\\])/g, '\\$1')}"`;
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
