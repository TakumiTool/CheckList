import type { TreeNode } from '../types';

export function childrenOf<T extends TreeNode>(list: T[], parentId: string): T[] {
  return list
    .filter((n) => n.parentId === parentId)
    .sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name, 'ja'));
}

/** 深さ優先で並べたフラットなリスト（親が存在しないノードはルート扱い） */
export function flattenTree<T extends TreeNode>(list: T[]): { node: T; depth: number }[] {
  const ids = new Set(list.map((n) => n.id));
  const out: { node: T; depth: number }[] = [];
  const visited = new Set<string>();
  const walk = (parentId: string, depth: number) => {
    for (const n of list
      .filter((x) => (parentId === '' ? x.parentId === '' || !ids.has(x.parentId) : x.parentId === parentId))
      .sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name, 'ja'))) {
      if (visited.has(n.id)) continue; // 循環参照対策
      visited.add(n.id);
      out.push({ node: n, depth });
      walk(n.id, depth + 1);
    }
  };
  walk('', 0);
  return out;
}

export function depthMap<T extends TreeNode>(list: T[]): Map<string, number> {
  return new Map(flattenTree(list).map(({ node, depth }) => [node.id, depth]));
}

export function pathOf<T extends TreeNode>(list: T[], id: string): T[] {
  const byId = new Map(list.map((n) => [n.id, n]));
  const path: T[] = [];
  let cur = byId.get(id);
  const seen = new Set<string>();
  while (cur && !seen.has(cur.id)) {
    seen.add(cur.id);
    path.unshift(cur);
    cur = byId.get(cur.parentId);
  }
  return path;
}

export function pathName<T extends TreeNode>(list: T[], id: string, sep = ' > '): string {
  return pathOf(list, id)
    .map((n) => n.name)
    .join(sep);
}

/** 自身を含む子孫ID */
export function descendantIds<T extends TreeNode>(list: T[], id: string): Set<string> {
  const result = new Set<string>([id]);
  let added = true;
  while (added) {
    added = false;
    for (const n of list) {
      if (!result.has(n.id) && result.has(n.parentId)) {
        result.add(n.id);
        added = true;
      }
    }
  }
  return result;
}

export function newId(prefix: string): string {
  return `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`.toUpperCase();
}

/** 兄弟内で sort を振り直す */
export function renumber<T extends TreeNode>(list: T[], parentId: string): T[] {
  const sibs = childrenOf(list, parentId);
  const order = new Map(sibs.map((n, i) => [n.id, i + 1]));
  return list.map((n) => (order.has(n.id) ? { ...n, sort: order.get(n.id)! } : n));
}

/** 兄弟内で上下に移動 */
export function moveNode<T extends TreeNode>(list: T[], id: string, dir: -1 | 1): T[] {
  const node = list.find((n) => n.id === id);
  if (!node) return list;
  const sibs = childrenOf(list, node.parentId);
  const idx = sibs.findIndex((n) => n.id === id);
  const swap = sibs[idx + dir];
  if (!swap) return list;
  const order = sibs.map((n) => n.id);
  order[idx] = swap.id;
  order[idx + dir] = id;
  const sortOf = new Map(order.map((nid, i) => [nid, i + 1]));
  return list.map((n) => (sortOf.has(n.id) ? { ...n, sort: sortOf.get(n.id)! } : n));
}

/** flattenTree 順の配列で、index i のノード配下（自身含む）に要素があるか */
export function subtreeHas(flat: { depth: number }[], counts: { length: number }[], i: number): boolean {
  for (let j = i; j < flat.length; j++) {
    if (j > i && flat[j].depth <= flat[i].depth) break;
    if (counts[j].length) return true;
  }
  return false;
}
