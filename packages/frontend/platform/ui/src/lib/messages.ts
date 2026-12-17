/*
 * An app's messages: the catalogs its libs ship (`customers`, `geo`…),
 * with the app's own messages/<locale>.json on top. A key the app's file
 * repeats from a lib overrides the lib's text, e.g. in messages/en.json
 *
 *   { "customers": { "fields": { "assignedToId": "Sales rep" } } }
 *
 * relabels @dafne/frontend-customers' "Assigned to" in this app only.
 */

type Tree = { [key: string]: string | Tree };

/**
 * The app's `Messages` (next-intl's AppConfig, in its i18n/global.d.ts):
 * its messages/en.json and the libs' catalogs, whose namespaces are the
 * libs' own (an override only changes a text). The app's
 * i18n/messages.check.ts fails on an override of a key the lib doesn't
 * have: every key of en.json must be one of `Messages`.
 */
export type AppMessages<App, Libs> = Omit<App, keyof Libs> & Libs;

function isTree(value: unknown): value is Tree {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function merge(base: Tree, top: Tree): Tree {
  const out: Tree = { ...base };
  for (const [key, value] of Object.entries(top)) {
    const under = out[key];
    out[key] = isTree(under) && isTree(value) ? merge(under, value) : value;
  }
  return out;
}

/**
 * The messages of i18n/request.ts: the libs' catalogs, then the app's
 * messages/<locale>.json deep-merged on top (its texts win).
 */
export function mergeMessages<Libs extends object>(app: object, libs: Libs): Libs {
  return merge(libs as Tree, app as Tree) as Libs;
}
