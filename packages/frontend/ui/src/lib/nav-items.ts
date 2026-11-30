import type { ComponentType } from "react";

/** An icon component (e.g. from lucide-react). */
export type NavIcon = ComponentType<{ className?: string }>;

/*
 * The tree's types take two optional parameters, so an app can keep its
 * navigation as data with these same types:
 * - `L`, the label: a message key instead of the text, translated where
 *   it's shown;
 * - `M`, fields of the app's own on every node (e.g. who may see it).
 */

interface LeafFields<L extends string> {
  label: L;
  url: string;
  icon?: NavIcon;
  children?: never;
}

// An interface, not an object type: the tree's types refer to themselves
// through it.
interface GroupFields<Child, L extends string> {
  label: L;
  url?: string;
  icon?: NavIcon;
  /** Open on first render (default true). Always opens on the active page. */
  defaultOpen?: boolean;
  children: Child[];
}

/** A page: always has a url. */
export type NavLeaf<L extends string = string, M = unknown> = M & LeafFields<L>;

/** A collapsible group; its url, if any, makes the label a link. */
export type NavGroup<Child, L extends string = string, M = unknown> = M &
  GroupFields<Child, L>;

type Level3<L extends string, M> = NavLeaf<L, M>;
type Level2<L extends string, M> = NavLeaf<L, M> | NavGroup<Level3<L, M>, L, M>;
/** A sidebar item: at most 3 levels (group → group → leaf). */
export type NavItem<L extends string = string, M = unknown> =
  | NavLeaf<L, M>
  | NavGroup<Level2<L, M>, L, M>;

/** Any node of the tree, whatever its level. */
export type NavNode<L extends string = string, M = unknown> =
  | NavLeaf<L, M>
  | (M & GroupFields<NavNode<L, M>, L>);

/** Whether a node is a group; narrows it, keeping its label and fields. */
export function isNavGroup<N extends NavNode<string, unknown>>(
  item: N,
): item is Extract<N, { children: unknown[] }> {
  return Array.isArray(item.children);
}

function matches(url: string, pathname: string) {
  if (url === "/") {
    return pathname === "/";
  }
  return pathname === url || pathname.startsWith(`${url}/`);
}

function* urls(items: readonly NavNode[]): Generator<string> {
  for (const item of items) {
    if (item.url) {
      yield item.url;
    }
    if (isNavGroup(item)) {
      yield* urls(item.children);
    }
  }
}

/**
 * The url of the active item for a path: the most specific match
 * ("/admin/users/1" picks "/admin/users" over "/admin"). "/" only matches
 * itself.
 */
export function findActiveUrl(
  items: readonly NavNode[],
  pathname: string | null | undefined,
): string | undefined {
  if (!pathname) {
    return undefined;
  }
  let best: string | undefined;
  for (const url of urls(items)) {
    if (matches(url, pathname) && (!best || url.length > best.length)) {
      best = url;
    }
  }
  return best;
}

/**
 * The nodes from the top level down to the active item for a path (see
 * `findActiveUrl`), e.g. for a breadcrumb: [Settings, Access, Users]. When
 * a group and a page inside it share the url, the path goes down to the
 * page. Empty when nothing matches.
 */
export function findNavPath<L extends string, M>(
  items: readonly NavNode<L, M>[],
  pathname: string | null | undefined,
): NavNode<L, M>[] {
  const url = findActiveUrl(items, pathname);
  const walk = (nodes: readonly NavNode<L, M>[]): NavNode<L, M>[] | undefined => {
    for (const node of nodes) {
      const children: readonly NavNode<L, M>[] | undefined = node.children;
      const below = children && walk(children);
      if (below) {
        return [node, ...below];
      }
      if (node.url === url) {
        return [node];
      }
    }
    return undefined;
  };
  return (url && walk(items)) || [];
}

/** Whether a group's descendants (not the group itself) include the url. */
export function containsUrl(
  group: NavGroup<NavNode>,
  url: string | undefined,
): boolean {
  if (!url) {
    return false;
  }
  for (const child of group.children) {
    if (child.url === url) {
      return true;
    }
    if (isNavGroup(child) && containsUrl(child, url)) {
      return true;
    }
  }
  return false;
}
