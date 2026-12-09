import type { ExpenseItemDto } from '@arweqah-platform/shared';
import { matchesText } from '@/shared/lib/text-match';

export type ExpenseMode = 'tree' | 'flat';

export interface ExpenseFilter {
  term: string;
  /** `1`, `2` or `3`; empty = every level. */
  level?: string;
  /** `used` or `unused`; empty = both. */
  usage?: string;
}

/** A node a project budget or spending touches. */
export const isUsedNode = (n: ExpenseItemDto): boolean => n.budget > 0 || n.spent > 0;

const matches = (n: ExpenseItemDto, f: ExpenseFilter): boolean => matchesText([n.name], f.term) && (!f.level || n.level === Number(f.level)) && (!f.usage || isUsedNode(n) === (f.usage === 'used'));

/** The nodes with the ids of every ancestor, so a match can be shown inside its stamp and group. */
function withAncestors(items: ExpenseItemDto[], hits: ExpenseItemDto[]): Set<string> {
  const byId = new Map(items.map((n) => [n.id, n]));
  const keep = new Set<string>();
  for (const hit of hits) {
    for (let node: ExpenseItemDto | undefined = hit; node && !keep.has(node.id); node = node.parentId ? byId.get(node.parentId) : undefined) keep.add(node.id);
  }
  return keep;
}

/** True when every ancestor of the node is open (a stamp always shows). */
function shownByOpen(n: ExpenseItemDto, byId: Map<string, ExpenseItemDto>, open: ReadonlySet<string>): boolean {
  for (let parent = n.parentId ? byId.get(n.parentId) : undefined; parent; parent = parent.parentId ? byId.get(parent.parentId) : undefined) {
    if (!open.has(parent.id)) return false;
  }
  return true;
}

/**
 * The rows the list shows. Flat: the matching nodes. Tree: while a search or filter is on, the matches with all their ancestors (opened);
 * otherwise every node whose ancestors are open.
 */
export function narrowExpenses(items: ExpenseItemDto[], filter: ExpenseFilter, mode: ExpenseMode, open: ReadonlySet<string>): ExpenseItemDto[] {
  const hits = items.filter((n) => matches(n, filter));
  if (mode === 'flat') return hits;
  if (filter.term.trim() || filter.level || filter.usage) {
    const keep = withAncestors(items, hits);
    return items.filter((n) => keep.has(n.id));
  }
  const byId = new Map(items.map((n) => [n.id, n]));
  return items.filter((n) => shownByOpen(n, byId, open));
}

/** Every node that has something under it: what «open all» opens. */
export const parentsOf = (items: ExpenseItemDto[]): string[] => items.filter((n) => n.childrenCount > 0).map((n) => n.id);

export interface ExpenseTotals {
  used: number;
  selectable: number;
  nodes: number;
  budget: number;
  spent: number;
  top: ExpenseItemDto | undefined;
}

/** The four cards and the footer: counted over the nodes a budget line can pick, so a stamp's figures are never added twice. */
export function expenseTotals(items: ExpenseItemDto[]): ExpenseTotals {
  const leaves = items.filter((n) => n.selectable);
  const used = leaves.filter(isUsedNode);
  const top = used.reduce<ExpenseItemDto | undefined>((best, n) => (!best || n.budget > best.budget ? n : best), undefined);
  return { used: used.length, selectable: leaves.length, nodes: items.length, budget: used.reduce((a, n) => a + n.budget, 0), spent: used.reduce((a, n) => a + n.spent, 0), top };
}
