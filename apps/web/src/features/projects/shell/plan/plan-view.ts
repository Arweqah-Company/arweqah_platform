import type { PlanRowDto } from '@arweqah-platform/shared';

export const PLAN_VIEWS = ['all', 'deliverables', 'late', 'owner', 'mine'] as const;
export type PlanView = (typeof PLAN_VIEWS)[number];

const DAY_MS = 86_400_000;
const dayNumber = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / DAY_MS;

/** The ids hidden because an ancestor is collapsed. */
export function hiddenByCollapse(rows: PlanRowDto[], collapsed: ReadonlySet<string>): Set<string> {
  const hidden = new Set<string>();
  const stack: { level: number; closed: boolean }[] = [];
  for (const row of rows) {
    while (stack.length && (stack[stack.length - 1] as { level: number }).level >= row.level) stack.pop();
    if (stack.some((s) => s.closed)) hidden.add(row.id);
    stack.push({ level: row.level, closed: collapsed.has(row.id) });
  }
  return hidden;
}

const matchesTab = (r: PlanRowDto, view: PlanView, me: string, today: string): boolean => {
  if (view === 'deliverables') return r.level <= 1;
  if (view === 'late') return r.leaf && r.status === 'late';
  if (view === 'owner') return r.leaf && r.milestone;
  if (view === 'mine') return r.leaf && r.assignee?.userId === me;
  return !!today;
};

/** The parents of the matching rows are kept so the result still reads as a tree. */
function keepWithParents(rows: PlanRowDto[], match: (r: PlanRowDto) => boolean): PlanRowDto[] {
  const keep = new Set<string>();
  rows.forEach((row, index) => {
    if (!match(row)) return;
    keep.add(row.id);
    for (let j = index - 1, level = row.level; j >= 0 && level > 0; j -= 1) {
      const above = rows[j] as PlanRowDto;
      if (above.level < level) {
        keep.add(above.id);
        level = above.level;
      }
    }
  });
  return rows.filter((r) => keep.has(r.id));
}

/** The rows of a view tab (the whole plan, stages and deliverables, late, held by the owner party, mine) and of the search (by name or WBS number), parents kept; a search ignores the collapse. */
export function filterRows(rows: PlanRowDto[], opts: { view: PlanView; term: string; me: string; today: string }): PlanRowDto[] {
  const term = opts.term.trim().toLowerCase();
  const byTab = opts.view === 'all' ? rows : keepWithParents(rows, (r) => matchesTab(r, opts.view, opts.me, opts.today));
  return term ? keepWithParents(byTab, (r) => r.name.toLowerCase().includes(term) || r.wbs === term) : byTab;
}

export interface PlanStats {
  progress: number;
  activities: number;
  done: number;
  late: number;
  nextMilestone: { name: string; end: string } | null;
  /** Days the plan ends after the project end (negative = before it); null while the plan or the project has no dates. */
  overrun: number | null;
  planEnd: string | null;
}

/** The figures over the plan's leaves: progress weighted by days, counts, the nearest milestone to come, and the plan's end against the project's end. */
export function planStats(rows: PlanRowDto[], projectEnd: string | null, today: string): PlanStats {
  const leaves = rows.filter((r) => r.leaf && r.start && r.end);
  const days = leaves.reduce((a, r) => a + r.days, 0);
  const milestones = leaves.filter((r) => r.milestone && (r.end as string) >= today).sort((a, b) => (a.end as string).localeCompare(b.end as string));
  const planEnd = leaves.reduce<string | null>((a, r) => (a === null || (r.end as string) > a ? (r.end as string) : a), null);
  return {
    progress: days ? leaves.reduce((a, r) => a + r.days * r.progress, 0) / days : 0,
    activities: leaves.length,
    done: leaves.filter((r) => r.status === 'done').length,
    late: leaves.filter((r) => r.status === 'late').length,
    nextMilestone: milestones[0] ? { name: milestones[0].name, end: milestones[0].end as string } : null,
    overrun: planEnd && projectEnd ? dayNumber(planEnd) - dayNumber(projectEnd) : null,
    planEnd,
  };
}
