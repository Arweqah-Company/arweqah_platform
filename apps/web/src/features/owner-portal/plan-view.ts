import type { PortalPlanRowDto } from '@arweqah-platform/shared';

export type PlanStatus = NonNullable<PortalPlanRowDto['status']>;

/** The index of each row's parent row in the flat, ordered list (the nearest earlier row one level up), or -1 for a top row. */
export function parentsOf(rows: PortalPlanRowDto[]): number[] {
  const stack: number[] = [];
  return rows.map((row, i) => {
    while (stack.length > 0 && (rows[stack[stack.length - 1] as number] as PortalPlanRowDto).level >= row.level) stack.pop();
    const parent = stack.length > 0 ? (stack[stack.length - 1] as number) : -1;
    stack.push(i);
    return parent;
  });
}

/** The ids of rows that have children, i.e. the ones that can fold. */
export function foldable(rows: PortalPlanRowDto[]): string[] {
  const parents = new Set(parentsOf(rows));
  return rows.filter((_, i) => parents.has(i)).map((r) => r.id);
}

/** The ids folded when the plan opens: every row with children from level 3 down (levels 1 and 2 start open). */
export function foldedAtStart(rows: PortalPlanRowDto[]): Set<string> {
  const folded = new Set(foldable(rows));
  for (const r of rows) if (r.level < 3) folded.delete(r.id);
  return folded;
}

export interface PlanFilter {
  q: string;
  status: string;
}

const matches = (r: PortalPlanRowDto, { q, status }: PlanFilter): boolean => {
  const text = q.trim().toLowerCase();
  return (!text || `${r.wbs} ${r.name}`.toLowerCase().includes(text)) && (!status || r.status === status);
};

/** What the tree shows: with a search or a status filter, the matching rows and the rows above them (never folded away); otherwise every row not under a folded one. */
export function visibleRows(rows: PortalPlanRowDto[], folded: Set<string>, filter: PlanFilter): PortalPlanRowDto[] {
  const parents = parentsOf(rows);
  if (filter.q.trim() || filter.status) {
    const keep = new Set<number>();
    rows.forEach((r, i) => {
      if (!matches(r, filter)) return;
      for (let at = i; at >= 0 && !keep.has(at); at = parents[at] as number) keep.add(at);
    });
    return rows.filter((_, i) => keep.has(i));
  }
  const hidden = (i: number): boolean => {
    for (let at = parents[i] as number; at >= 0; at = parents[at] as number) if (folded.has((rows[at] as PortalPlanRowDto).id)) return true;
    return false;
  };
  return rows.filter((_, i) => !hidden(i));
}

export interface PlanSummary {
  progress: number;
  total: number;
  counts: Record<PlanStatus, number>;
  next: PortalPlanRowDto | null;
}

/** The figures above the plan, from its leaf rows: the average progress, how many are in each state, and the next one that ends (not done, ending today or later). */
export function summarize(rows: PortalPlanRowDto[], today: string): PlanSummary {
  const leaves = rows.filter((r) => r.leaf);
  const counts: Record<PlanStatus, number> = { not_started: 0, in_progress: 0, done: 0, late: 0 };
  for (const r of leaves) if (r.status) counts[r.status] += 1;
  const progress = leaves.length ? Math.round(leaves.reduce((sum, r) => sum + r.progress, 0) / leaves.length) : 0;
  const upcoming = leaves.filter((r) => r.status !== 'done' && r.end && r.end >= today).sort((a, b) => (a.end as string).localeCompare(b.end as string));
  return { progress, total: leaves.length, counts, next: upcoming[0] ?? null };
}

/** Where a date falls between the plan's first start and last end, as a percentage (0 to 100). */
export function positionOf(date: string, from: string, to: string): number {
  const span = Date.parse(to) - Date.parse(from);
  if (span <= 0) return 0;
  return Math.max(0, Math.min(100, ((Date.parse(date) - Date.parse(from)) / span) * 100));
}

/** The first start and the last end of the dated rows, or null when no row has dates. */
export function rangeOf(rows: PortalPlanRowDto[]): { from: string; to: string } | null {
  const starts = rows.map((r) => r.start).filter((d): d is string => !!d).sort();
  const ends = rows.map((r) => r.end).filter((d): d is string => !!d).sort();
  const from = starts[0] ?? ends[0];
  const to = ends[ends.length - 1] ?? starts[starts.length - 1];
  return from && to ? { from, to } : null;
}

/** The first day of each month inside the range, for the ruler: `2026-12-01`. */
export function monthsOf(from: string, to: string): string[] {
  const out: string[] = [];
  const end = Date.parse(to);
  for (let d = new Date(`${from.slice(0, 7)}-01T00:00:00Z`); d.getTime() <= end; d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1))) out.push(d.toISOString().slice(0, 10));
  return out;
}
