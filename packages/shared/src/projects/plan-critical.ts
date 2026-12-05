/** The critical path of the plan: for each activity with nothing under it, how many working days it can slip without moving the end of the plan (total float). Zero or less is critical, unless the work is done. Worked out on working-day indexes from the dates as planned, the links between activities and the binding dates. */
import { EVERY_DAY, type WorkCalendar } from './plan-calendar';
import { dependencyOrder, type DepNode } from './plan-schedule';

export interface Float {
  /** Working days the activity can slip without moving the end of the plan. */
  float: number;
  critical: boolean;
}

interface Late {
  /** Latest exclusive finish index. */
  lf: number;
  /** Duration in working days. */
  days: number;
}

/** The latest exclusive finish a link allows the predecessor (of `days` days), given the successor's latest finish. */
function latestFinish(link: { type: string; lag: number }, successor: Late, days: number): number {
  const lateStart = successor.lf - successor.days;
  switch (link.type) {
    case 'FS': return lateStart - link.lag;
    case 'SS': return lateStart - link.lag + days;
    case 'FF': return successor.lf - link.lag;
    default: return successor.lf - link.lag - 1 + days;
  }
}

/** Total float of every dated leaf; empty when the links go in a circle or nothing has dates. */
export function floatsOf(nodes: DepNode[], cal: WorkCalendar = EVERY_DAY): Map<string, Float> {
  const leaves = nodes.filter((n) => n.leaf && n.start && n.end);
  const order = dependencyOrder(leaves);
  const out = new Map<string, Float>();
  if (!order || leaves.length === 0) return out;
  const byId = new Map(leaves.map((n) => [n.id, n]));
  const finish = (n: DepNode) => cal.after(n.end as string);
  const end = Math.max(...leaves.map(finish));
  const late = new Map<string, Late>();
  for (const id of [...order].reverse()) {
    const node = byId.get(id) as DepNode;
    const days = cal.span(node.start as string, node.end as string);
    const caps = leaves.flatMap((s) => s.links.filter((l) => l.pred === id).map((l) => latestFinish(l, late.get(s.id) as Late, days)));
    const lf = Math.min(end, ...caps, ...(node.mustEnd ? [cal.after(node.mustEnd)] : []));
    late.set(id, { lf, days });
    const float = lf - finish(node);
    out.set(id, { float, critical: !node.done && float <= 0 });
  }
  return out;
}
