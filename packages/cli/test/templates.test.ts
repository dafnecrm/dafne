import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const REPO = join(import.meta.dirname, '../../..');

/**
 * The namespaces the shared frontend libs (auth, forms…), the user menu and
 * the no-access page read from the app's catalog: a generated app needs every key
 * apps/sales/web has there, or its typecheck fails (next-intl's typed keys).
 */
const SHARED_NAMESPACES = ['common', 'form', 'auth', 'account'];

const keys = (value: unknown, prefix = ''): string[] =>
  value && typeof value === 'object'
    ? Object.entries(value).flatMap(([key, child]) => keys(child, `${prefix}${key}.`))
    : [prefix.slice(0, -1)];

describe('frontend-app template catalogs', () => {
  for (const locale of ['en', 'it']) {
    it(`have the shared keys of apps/sales/web/messages/${locale}.json`, () => {
      const sales = JSON.parse(readFileSync(join(REPO, `apps/sales/web/messages/${locale}.json`), 'utf8'));
      // The tags are inside strings: the file is JSON as it is.
      const template = JSON.parse(readFileSync(join(REPO, `packages/cli/templates/frontend-app/messages/${locale}.json.ejs`), 'utf8'));
      const have = new Set(keys(template));
      const missing = SHARED_NAMESPACES.flatMap((ns) => keys(sales[ns], `${ns}.`)).filter((key) => !have.has(key));
      expect(missing).toEqual([]);
    });
  }
});
