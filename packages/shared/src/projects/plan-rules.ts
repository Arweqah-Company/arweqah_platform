/** The rules of the plan tree, shared by the API (when a plan is saved and read) and the screen (while a plan is being edited), so both give the same numbering, totals and verdicts. */
import type { PlanItemInput, PlanItemStatus, PlanRowDto, PlanStoredItem } from './plan';
import { EVERY_DAY, type WorkCalendar } from './plan-calendar';
import { conflictsOf, dependencyProblem, type DependencyProblemCode, type DepNode } from './plan-schedule';

/** What is wrong with a plan being saved: the first row, a level that skips, a level deeper than the project's last level, a leaf without dates or with the end before the start. */
export type PlanProblem = { code: 'PLAN_FIRST_LEVEL' | 'PLAN_LEVEL_SKIP' | 'PLAN_LEVEL_TOO_DEEP' | 'PLAN_DATES_REQUIRED' | 'PLAN_DATES_ORDER' | DependencyProblemCode; row: number };

/** A row is a leaf when the next row is not deeper than it. */
export const isLeaf = (items: { level: number }[], index: number): boolean => !(items[index + 1] && (items[index + 1] as { level: number }).level > (items[index] as { level: number }).level);

const levelProblem = (items: PlanItemInput[], row: number, lastLevel: number): PlanProblem['code'] | null => {
  const item = items[row] as PlanItemInput;
  const previous = items[row - 1];
  if (row === 0 && item.level !== 0) return 'PLAN_FIRST_LEVEL';
  if (previous && item.level > previous.level + 1) return 'PLAN_LEVEL_SKIP';
  return item.level > lastLevel ? 'PLAN_LEVEL_TOO_DEEP' : null;
};

const dateProblem = (item: PlanItemInput): PlanProblem['code'] | null => {
  if (!item.start || !item.end) return 'PLAN_DATES_REQUIRED';
  return item.end < item.start ? 'PLAN_DATES_ORDER' : null;
};

/** The dependencies of the rows being saved as the dependency rules see them: a row is known by its id or by the `ref` the screen gave it, and a link points at either. */
function nodesOf(items: PlanItemInput[]): DepNode[] {
  const own = (item: PlanItemInput, index: number) => item.id ?? item.ref ?? `#${index}`;
  const known = new Map<string, string>();
  items.forEach((item, index) => { for (const k of [item.id, item.ref]) if (k) known.set(k, own(item, index)); });
  return items.map((item, index) => ({ id: own(item, index), leaf: isLeaf(items, index), start: item.start, end: item.end, links: item.dependencies.map((d) => ({ pred: known.get(d.pred) ?? d.pred, type: d.type, lag: d.lag })) }));
}

/** The structure rules of the plan: stage → deliverable → general activity → detailed activity (the last level is the project's setting), every item under an item of the level before it, dates on every leaf, and links that point at another row with nothing under it and never go in a circle. */
export function checkPlan(items: PlanItemInput[], lastLevel: number): PlanProblem | null {
  for (const [row, item] of items.entries()) {
    const code = levelProblem(items, row, lastLevel) ?? (isLeaf(items, row) ? dateProblem(item) : null);
    if (code) return { code, row };
  }
  const link = dependencyProblem(nodesOf(items));
  return link ? { code: link.code, row: Math.max(0, link.index) } : null;
}

/** The parent of each row: the nearest row above it with a smaller level. */
export function parentIndexes(items: { level: number }[]): (number | null)[] {
  const stack: number[] = [];
  return items.map((item, index) => {
    while (stack.length && (items[stack[stack.length - 1] as number] as { level: number }).level >= item.level) stack.pop();
    const parent = stack.length ? (stack[stack.length - 1] as number) : null;
    stack.push(index);
    return parent;
  });
}

/** Done when 100; late when its end is before today and it is not done; in progress when begun (progress above 0 or its start has come); otherwise not started. */
export function statusOf(row: { progress: number; start: string; end: string }, today: string): PlanItemStatus {
  if (row.progress >= 100) return 'done';
  if (row.end < today) return 'late';
  return row.progress > 0 || row.start <= today ? 'in_progress' : 'not_started';
}

export interface Person {
  nameAr: string;
  nameEn: string;
}

const leavesUnder = (rows: PlanRowDto[], index: number): PlanRowDto[] => {
  const parent = rows[index] as PlanRowDto;
  const leaves: PlanRowDto[] = [];
  for (let j = index + 1; j < rows.length && (rows[j] as PlanRowDto).level > parent.level; j += 1) if ((rows[j] as PlanRowDto).leaf && (rows[j] as PlanRowDto).start) leaves.push(rows[j] as PlanRowDto);
  return leaves;
};

/** A parent's dates (earliest start, latest end), days, and progress (the leaves' average weighted by their days). */
function totalOf(row: PlanRowDto, leaves: PlanRowDto[], cal: WorkCalendar): void {
  const based = leaves.filter((x) => x.baselineStart && x.baselineEnd);
  row.baselineStart = based.map((x) => x.baselineStart as string).sort()[0] ?? null;
  row.baselineEnd = based.map((x) => x.baselineEnd as string).sort().at(-1) ?? null;
  row.start = leaves.reduce((a, x) => ((x.start as string) < a ? (x.start as string) : a), leaves[0]?.start as string);
  row.end = leaves.reduce((a, x) => ((x.end as string) > a ? (x.end as string) : a), leaves[0]?.end as string);
  const total = leaves.reduce((a, x) => a + x.days, 0);
  row.days = cal.span(row.start, row.end);
  row.progress = total ? leaves.reduce((a, x) => a + x.days * x.progress, 0) / total : 0;
}

/** What a leaf with both dates adds: its days and its status. */
function leafFacts(item: PlanStoredItem, leaf: boolean, today: string, cal: WorkCalendar): Pick<PlanRowDto, 'days' | 'status'> {
  if (!leaf || !item.start || !item.end) return { days: 0, status: null };
  return { days: cal.span(item.start, item.end), status: statusOf({ progress: item.progress, start: item.start, end: item.end }, today) };
}

const EXTRA_DATES = ['actualStart', 'actualEnd', 'noEarlierThan', 'bindingDate', 'baselineStart', 'baselineEnd'] as const;

/** The extra dates of a row (actual, constraints, baseline): only a leaf has them. */
const extraDates = (item: PlanStoredItem, leaf: boolean): Pick<PlanRowDto, (typeof EXTRA_DATES)[number]> =>
  Object.fromEntries(EXTRA_DATES.map((k) => [k, leaf ? item[k] : null])) as Pick<PlanRowDto, (typeof EXTRA_DATES)[number]>;

/** One stored row as the screen shows it, with its numbering; a parent's totals are filled in after. */
function toRow(item: PlanStoredItem, leaf: boolean, ids: { wbs: string; num: number }, facts: { today: string; person: Person | undefined; cal: WorkCalendar }): PlanRowDto {
  return {
    id: item.id, parentId: item.parentId, level: item.level, wbs: ids.wbs, num: ids.num, name: item.name, leaf,
    start: leaf ? item.start : null, end: leaf ? item.end : null, progress: leaf ? item.progress : 0,
    ...leafFacts(item, leaf, facts.today, facts.cal),
    milestone: leaf && item.milestone, assignee: leaf && item.assigneeUserId && facts.person ? { userId: item.assigneeUserId, ...facts.person } : null,
    dependencies: [], conflict: false,
    ...extraDates(item, leaf), note: item.note, tone: item.tone, deviation: null,
  };
}

/** The rows as the screen shows them: numbering (1, 1.1, 1.1.1), leaves, a parent's totals from its leaves, and the status of each leaf. */
export function computeRows(items: PlanStoredItem[], today: string, people: Map<string, Person>, cal: WorkCalendar = EVERY_DAY): PlanRowDto[] {
  const counters = [0, 0, 0, 0];
  const rows = items.map((item, index) => {
    counters[item.level] = (counters[item.level] ?? 0) + 1;
    for (let k = item.level + 1; k < counters.length; k += 1) counters[k] = 0;
    return toRow(item, isLeaf(items, index), { wbs: counters.slice(0, item.level + 1).join('.'), num: index + 1 }, { today, cal, person: item.assigneeUserId ? people.get(item.assigneeUserId) : undefined });
  });
  rows.forEach((row, index) => {
    const leaves = row.leaf ? [] : leavesUnder(rows, index);
    if (leaves.length > 0) totalOf(row, leaves, cal);
  });
  withDependencies(rows, items, cal);
  for (const row of rows) row.deviation = row.baselineEnd && row.end ? cal.after(row.end) - cal.after(row.baselineEnd) : null;
  return rows;
}

/** Fills each leaf's dependencies (with the predecessor's WBS number) and marks the ones whose dates break a link. */
function withDependencies(rows: PlanRowDto[], items: PlanStoredItem[], cal: WorkCalendar): void {
  const at = new Map(rows.map((r) => [r.id, r]));
  rows.forEach((row, index) => {
    const links = row.leaf ? ((items[index] as PlanStoredItem).dependencies ?? []).filter((d) => at.has(d.predecessorId)) : [];
    row.dependencies = links.map((d) => ({ predecessorId: d.predecessorId, predecessorWbs: (at.get(d.predecessorId) as PlanRowDto).wbs, predecessorNum: (at.get(d.predecessorId) as PlanRowDto).num, type: d.type, lag: d.lag }));
  });
  const bad = conflictsOf(rows.map((r) => ({ id: r.id, leaf: r.leaf, start: r.start, end: r.end, notBefore: r.noEarlierThan, mustEnd: r.bindingDate, links: r.dependencies.map((d) => ({ pred: d.predecessorId, type: d.type, lag: d.lag })) })), cal);
  for (const row of rows) row.conflict = bad.has(row.id);
}
