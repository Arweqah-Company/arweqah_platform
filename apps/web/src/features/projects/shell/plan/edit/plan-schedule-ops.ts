import { autoDates, computeRows, dependencyProblem, distributeDays, fitDurations, parentIndexes, scheduleByDependencies, type AutoItem, type DepNode, type Link, type PlanRowDto, type PlanStoredItem, type WorkCalendar } from '@arweqah-platform/shared';
import { subtreeEnd, type EditRow } from './plan-edit';

/** What the schedule needs besides the rows: today, and the project's working-days calendar (durations and lags count only those days). */
export interface Ctx {
  today: string;
  cal: WorkCalendar;
}

/** The rows the way the plan tree shows them (numbering, leaves, parent totals), keyed like the working rows. */
export const calcRows = (rows: EditRow[], ctx: Ctx): PlanRowDto[] =>
  computeRows(rows.map<PlanStoredItem>((r) => ({ id: r.key, parentId: null, level: r.level, name: r.name, start: r.start, end: r.end, progress: r.progress, assigneeUserId: r.assigneeUserId, milestone: r.milestone, dependencies: r.dependencies.map((d) => ({ predecessorId: d.pred, type: d.type, lag: d.lag })), actualStart: r.actualStart, actualEnd: r.actualEnd, noEarlierThan: r.noEarlierThan, bindingDate: r.bindingDate, note: '', tone: r.tone, baselineStart: null, baselineEnd: null })), ctx.today, new Map(), ctx.cal);

const linksOf = (row: EditRow): Link[] => row.dependencies.map((d) => ({ pred: d.pred, type: d.type, lag: d.lag }));

const nodes = (rows: EditRow[], calc: PlanRowDto[]): DepNode[] => rows.map((r, i) => ({ id: r.key, leaf: (calc[i] as PlanRowDto).leaf, start: r.start, end: r.end, links: linksOf(r), notBefore: r.noEarlierThan, mustEnd: r.bindingDate, done: r.progress >= 100 || !!r.actualEnd }));

export interface OpResult {
  rows: EditRow[];
  /** `none` no links to schedule · `cycle` links in a circle · `unchanged` all respected · `changed` some moved. */
  status: 'none' | 'cycle' | 'unchanged' | 'changed';
  count: number;
}

/** «Schedule by dependencies»: later (never earlier) for what breaks a link. */
export function scheduleRows(rows: EditRow[], ctx: Ctx): OpResult {
  const result = scheduleByDependencies(nodes(rows, calcRows(rows, ctx)), ctx.cal);
  if (result.status === 'none' || result.status === 'cycle' || result.status === 'unchanged') return { rows, status: result.status, count: 0 };
  return { rows: rows.map((r) => ({ ...r, ...(result.dates.get(r.key) ?? {}) })), status: 'changed', count: result.dates.size };
}

const autoItems = (rows: EditRow[], calc: PlanRowDto[], cal: WorkCalendar): AutoItem[] => {
  const parents = parentIndexes(rows);
  return rows.map((r, i) => ({ id: r.key, level: r.level, days: r.start && r.end ? cal.span(r.start, r.end) : 1, leaf: (calc[i] as PlanRowDto).leaf, parent: parents[i] ?? null, links: linksOf(r), notBefore: r.noEarlierThan }));
};

/** Dates from the project start, the durations and the links («Calculate now», and every edit in automatic mode). `cycle` when the links go in a circle. */
export function recalcRows(rows: EditRow[], projectStart: string, ctx: Ctx): OpResult {
  const dates = autoDates(autoItems(rows, calcRows(rows, ctx), ctx.cal), projectStart, ctx.cal);
  if (!dates) return { rows, status: 'cycle', count: 0 };
  const calc = calcRows(rows, ctx);
  let count = 0;
  const next = rows.map((r, i) => {
    const d = dates.get(r.key);
    if (!d || !(calc[i] as PlanRowDto).leaf || (d.start === r.start && d.end === r.end)) return r;
    count += 1;
    return { ...r, start: d.start, end: d.end };
  });
  return { rows: next, status: count ? 'changed' : 'unchanged', count };
}

/** The duration of a row: a leaf takes it as `end = start + days − 1`; a parent spreads it over its leaves in proportion (each at least a day). */
export function setDuration(rows: EditRow[], index: number, days: number, ctx: Ctx): EditRow[] {
  const n = Math.max(1, Math.round(days));
  const calc = calcRows(rows, ctx);
  const row = rows[index] as EditRow;
  if ((calc[index] as PlanRowDto).leaf) return rows.map((r) => (r.key === row.key && r.start ? { ...r, end: ctx.cal.finish(r.start, n) } : r));
  const leafIdx = rows.flatMap((_, i) => (i > index && i < subtreeEnd(rows, index) && (calc[i] as PlanRowDto).leaf ? [i] : []));
  const parts = distributeDays(leafIdx.map((i) => (calc[i] as PlanRowDto).days), n);
  return rows.map((r, i) => {
    const at = leafIdx.indexOf(i);
    return at >= 0 && r.start ? { ...r, end: ctx.cal.finish(r.start, parts[at] as number) } : r;
  });
}

/** «Fit to project end»: every leaf's duration scaled by one ratio so the plan spans the project, then the dates calculated again. */
export function fitRows(rows: EditRow[], span: { start: string; end: string }, ctx: Ctx): OpResult {
  const calc = calcRows(rows, ctx);
  const leafIdx = rows.flatMap((_, i) => ((calc[i] as PlanRowDto).leaf ? [i] : []));
  const days = leafIdx.map((i) => (calc[i] as PlanRowDto).days || 1);
  const planStart = leafIdx.map((i) => (calc[i] as PlanRowDto).start as string).sort()[0] ?? span.start;
  const planEnd = leafIdx.map((i) => (calc[i] as PlanRowDto).end as string).sort().at(-1) ?? span.end;
  const scaled = fitDurations(days, ctx.cal.span(planStart, planEnd), ctx.cal.span(span.start, span.end));
  const resized = rows.map((r, i) => {
    const at = leafIdx.indexOf(i);
    return at >= 0 && r.start ? { ...r, end: ctx.cal.finish(r.start, scaled[at] as number) } : r;
  });
  return recalcRows(resized, span.start, ctx);
}

/** «Link selected»: each selected leaf depends (FS) on the leaf before it in plan order; needs two or more. */
export function linkSelected(rows: EditRow[], keys: ReadonlySet<string>, ctx: Ctx): { rows: EditRow[]; count: number } {
  const calc = calcRows(rows, ctx);
  const picked = rows.flatMap((r, i) => (keys.has(r.key) && (calc[i] as PlanRowDto).leaf ? [r.key] : []));
  const next = rows.map((r) => {
    const at = picked.indexOf(r.key);
    const prev = at > 0 ? (picked[at - 1] as string) : null;
    return prev && !r.dependencies.some((d) => d.pred === prev) ? { ...r, dependencies: [...r.dependencies, { pred: prev, type: 'FS' as const, lag: 0 }] } : r;
  });
  return { rows: next, count: Math.max(0, picked.length - 1) };
}

/** Why a link drawn on the chart was refused: it points at itself, one end is a parent, or it would make a circle. */
export type AddLinkError = 'self' | 'notLeaf' | 'cycle';

/** The link drawn from one row to another on the chart: `to` waits for `from` with the given type (an existing link between the two takes the new type). Refused when it breaks the dependency rules. */
export function addLinkRows(rows: EditRow[], link: { from: string; to: string; type: Link['type'] }, ctx: Ctx): { rows: EditRow[] } | { error: AddLinkError } {
  const { from, to, type } = link;
  if (from === to) return { error: 'self' };
  const calc = calcRows(rows, ctx);
  const leaf = (key: string) => (calc[rows.findIndex((r) => r.key === key)] as PlanRowDto | undefined)?.leaf;
  if (!leaf(from) || !leaf(to)) return { error: 'notLeaf' };
  const next = rows.map((r) => (r.key === to ? { ...r, dependencies: [...r.dependencies.filter((d) => d.pred !== from), { pred: from, type, lag: r.dependencies.find((d) => d.pred === from)?.lag ?? 0 }] } : r));
  return dependencyProblem(nodes(next, calcRows(next, ctx))) ? { error: 'cycle' } : { rows: next };
}

/** «Unlink»: removes the links of the selected rows (what they depend on). */
export function unlinkSelected(rows: EditRow[], keys: ReadonlySet<string>): { rows: EditRow[]; count: number } {
  let count = 0;
  const next = rows.map((r) => {
    if (!keys.has(r.key) || r.dependencies.length === 0) return r;
    count += r.dependencies.length;
    return { ...r, dependencies: [] };
  });
  return { rows: next, count };
}
