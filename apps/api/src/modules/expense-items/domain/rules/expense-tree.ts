import type { ExpenseNode } from '../types/expense-item.types';

export interface ExpenseTree {
  /** Every node, parents before their children, siblings by position. */
  ordered: ExpenseNode[];
  children: Map<string, ExpenseNode[]>;
  byId: Map<string, ExpenseNode>;
}

/** Arranges the flat rows as the tree is read: a stamp, then its groups, each followed by its items. */
export function buildTree(nodes: ExpenseNode[]): ExpenseTree {
  const children = new Map<string, ExpenseNode[]>();
  const roots: ExpenseNode[] = [];
  for (const node of nodes) {
    if (node.parentId === null) roots.push(node);
    else children.set(node.parentId, [...(children.get(node.parentId) ?? []), node]);
  }
  const bySeq = (a: ExpenseNode, b: ExpenseNode) => a.seq - b.seq;
  const ordered: ExpenseNode[] = [];
  const walk = (list: ExpenseNode[]) => {
    for (const node of [...list].sort(bySeq)) {
      ordered.push(node);
      walk(children.get(node.id) ?? []);
    }
  };
  walk(roots);
  return { ordered, children, byId: new Map(nodes.map((n) => [n.id, n])) };
}

/** The ids of a node and of everything under it. */
export function subtreeIds(tree: ExpenseTree, id: string): string[] {
  return [id, ...(tree.children.get(id) ?? []).flatMap((child) => subtreeIds(tree, child.id))];
}

/** The names from the stamp down to the node. */
export function pathOf(tree: ExpenseTree, node: ExpenseNode): string[] {
  const parent = node.parentId ? tree.byId.get(node.parentId) : undefined;
  return [...(parent ? pathOf(tree, parent) : []), node.name];
}
