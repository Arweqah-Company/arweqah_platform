/** The critical path of the plan: for each activity with nothing under it, how many days it can slip without moving the end of the plan (total float). Zero or less is critical. Calendar days, from the dates as planned and the links between activities. */
import { addDays, dependencyOrder, spanDays, type DepNode } from './plan-schedule';

export interface Float {
  /** Days the activity can slip without moving the end of the plan. */
  float: number;
  critical: boolean;
}

/** The latest finish a link allows the predecessor, given the successor's latest start and finish. */
function latestFinish(link: { type: string; lag: number }, successor: { ls: string; lf: string }, predDays: number): string {
  switch (link.type) {
    case 'FS': return addDays(successor.ls, -1 - link.lag);
    case 'SS': return addDays(successor.ls, predDays - 1 - link.lag);
    case 'FF': return addDays(successor.lf, -link.lag);
    default: return addDays(successor.lf, predDays - 1 - link.lag);
  }
}

/** Total float of every dated leaf; empty when the links go in a circle or nothing has dates. */
export function floatsOf(nodes: DepNode[]): Map<string, Float> {
  const leaves = nodes.filter((n) => n.leaf && n.start && n.end);
  const order = dependencyOrder(leaves);
  const out = new Map<string, Float>();
  if (!order || leaves.length === 0) return out;
  const byId = new Map(leaves.map((n) => [n.id, n]));
  const end = leaves.map((n) => n.end as string).sort().at(-1) as string;
  const late = new Map<string, { ls: string; lf: string }>();
  for (const id of [...order].reverse()) {
    const node = byId.get(id) as DepNode;
    const days = spanDays(node.start as string, node.end as string);
    const caps = leaves.flatMap((s) => s.links.filter((l) => l.pred === id).map((l) => latestFinish(l, late.get(s.id) as { ls: string; lf: string }, days)));
    const lf = [end, ...caps].sort()[0] as string;
    late.set(id, { lf, ls: addDays(lf, -(days - 1)) });
    const float = spanDays(node.end as string, lf) - 1;
    out.set(id, { float, critical: float <= 0 });
  }
  return out;
}
