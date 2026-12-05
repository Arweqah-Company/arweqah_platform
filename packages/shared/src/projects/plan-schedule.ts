/** Dependencies and dates of the plan, shared by the API (when a plan is saved) and the screen (the dependencies window, «schedule by dependencies», automatic dates), so both agree on what a conflict is and where an activity goes. Durations and lags count working days of the project's calendar (every day when none is given). */
import type { DependencyType } from './plan';
import { EVERY_DAY, type WorkCalendar } from './plan-calendar';

const DAY_MS = 86_400_000;
const dayNumber = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / DAY_MS;
const dayIso = (n: number) => new Date(n * DAY_MS).toISOString().slice(0, 10);

export const addDays = (iso: string, n: number): string => dayIso(dayNumber(iso) + n);
/** Calendar days from `start` to `end`, both counted (the time axis of the chart); durations use the calendar's `span`. */
export const spanDays = (start: string, end: string): number => dayNumber(end) - dayNumber(start) + 1;

export interface Link {
  pred: string;
  type: DependencyType;
  lag: number;
}

/** A row as the dependency rules see it: only a leaf has dates and links. */
export interface DepNode {
  id: string;
  leaf: boolean;
  start: string | null;
  end: string | null;
  links: Link[];
  /** «Not earlier than»: the earliest day it may start. */
  notBefore?: string | null;
  /** The binding date: the day it must end by. */
  mustEnd?: string | null;
  /** Finished work is never critical. */
  done?: boolean;
}

export type DependencyProblemCode = 'PLAN_DEP_SELF' | 'PLAN_DEP_DUPLICATE' | 'PLAN_DEP_UNKNOWN' | 'PLAN_DEP_NOT_LEAF' | 'PLAN_DEP_CYCLE';

/** The earliest start an activity of `days` working days may have under one link to a predecessor with these dates (SF: it finishes on or after the predecessor's start day). */
export function earliestStart(link: Link, pred: { start: string; end: string }, days: number, cal: WorkCalendar = EVERY_DAY): string {
  const ps = cal.first(pred.start);
  const pf = cal.after(pred.end);
  const by: Record<DependencyType, number> = { FS: pf + link.lag, SS: ps + link.lag, FF: pf + link.lag - days, SF: ps + link.lag - days + 1 };
  return cal.at(by[link.type]);
}

const nodeProblem = (node: DepNode, byId: Map<string, DepNode>): DependencyProblemCode | null => {
  const seen = new Set<string>();
  for (const link of node.links) {
    const pred = byId.get(link.pred);
    if (link.pred === node.id) return 'PLAN_DEP_SELF';
    if (seen.has(link.pred)) return 'PLAN_DEP_DUPLICATE';
    seen.add(link.pred);
    if (!pred) return 'PLAN_DEP_UNKNOWN';
    if (!pred.leaf) return 'PLAN_DEP_NOT_LEAF';
  }
  return null;
};

/** The ids in an order where every predecessor comes before what depends on it, or null when the links go in a circle (Kahn's algorithm). */
export function dependencyOrder(nodes: DepNode[]): string[] | null {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const waiting = new Map(nodes.map((n) => [n.id, n.links.filter((l) => byId.has(l.pred)).length]));
  const queue = nodes.filter((n) => waiting.get(n.id) === 0).map((n) => n.id);
  const order: string[] = [];
  while (queue.length) {
    const id = queue.shift() as string;
    order.push(id);
    for (const n of nodes) {
      if (!n.links.some((l) => l.pred === id)) continue;
      const left = (waiting.get(n.id) as number) - n.links.filter((l) => l.pred === id).length;
      waiting.set(n.id, left);
      if (left === 0) queue.push(n.id);
    }
  }
  return order.length === nodes.length ? order : null;
}

/** The first row with a wrong link (to itself, twice to the same row, to a row that is not there or has rows under it) or in a circle; links of a row that has rows under it are ignored. */
export function dependencyProblem(nodes: DepNode[]): { code: DependencyProblemCode; index: number } | null {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const live = nodes.map((n) => (n.leaf ? n : { ...n, links: [] }));
  for (const [index, node] of live.entries()) {
    const code = nodeProblem(node, byId);
    if (code) return { code, index };
  }
  if (dependencyOrder(live)) return null;
  return { code: 'PLAN_DEP_CYCLE', index: live.findIndex((n) => n.links.length > 0) };
}

type Dated = { start: string | null; end: string | null };

/** The start each link asks of an activity of `days` days, given where the predecessors stand now. */
const linkStarts = (node: DepNode, days: number, where: (id: string) => Dated | undefined, cal: WorkCalendar): string[] =>
  node.links.flatMap((l) => {
    const p = where(l.pred);
    return p?.start && p.end ? [earliestStart(l, { start: p.start, end: p.end }, days, cal)] : [];
  });

/** Whether a dated activity breaks a link, starts before its «not earlier than», or ends after its binding date. */
function isBroken(node: DepNode & { start: string; end: string }, byId: Map<string, DepNode>, cal: WorkCalendar): boolean {
  if ((node.notBefore && node.start < node.notBefore) || (node.mustEnd && node.end > node.mustEnd)) return true;
  const own = cal.first(node.start);
  return linkStarts(node, cal.span(node.start, node.end), (id) => byId.get(id), cal).some((s) => own < cal.first(s));
}

/** The ids of the rows whose dates break one of their links. */
export function conflictsOf(nodes: DepNode[], cal: WorkCalendar = EVERY_DAY): Set<string> {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  return new Set(nodes.filter((n): n is DepNode & { start: string; end: string } => n.leaf && !!n.start && !!n.end && isBroken(n as DepNode & { start: string; end: string }, byId, cal)).map((n) => n.id));
}

export interface ScheduleResult {
  status: 'none' | 'cycle' | 'unchanged' | 'changed';
  /** The new dates of the rows that moved. */
  dates: Map<string, { start: string; end: string }>;
}

/** Where one activity must move to respect its links and «not earlier than», or null when it stays (it only ever moves later, with the same length). */
function laterSpan(node: DepNode, own: { start: string; end: string }, where: (id: string) => Dated | undefined, cal: WorkCalendar): { start: string; end: string } | null {
  const days = cal.span(own.start, own.end);
  const asked = [...linkStarts(node, days, where, cal), ...(node.notBefore ? [cal.at(cal.first(node.notBefore))] : [])];
  const latest = asked.reduce((a, b) => (b > a ? b : a), own.start);
  return latest <= own.start ? null : { start: latest, end: cal.finish(latest, days) };
}

const hasLinks = (nodes: DepNode[]): boolean => nodes.some((n) => n.leaf && (n.links.length > 0 || !!n.notBefore));

/** «Schedule by dependencies»: moves later (never earlier), with the same length, every activity that breaks a link. Stops on a circle. */
export function scheduleByDependencies(nodes: DepNode[], cal: WorkCalendar = EVERY_DAY): ScheduleResult {
  if (!hasLinks(nodes)) return { status: 'none', dates: new Map() };
  const order = dependencyOrder(nodes.map((n) => (n.leaf ? n : { ...n, links: [] })));
  if (!order) return { status: 'cycle', dates: new Map() };
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const now = new Map<string, Dated>(nodes.map((n) => [n.id, { start: n.start, end: n.end }]));
  const moved = new Map<string, { start: string; end: string }>();
  for (const id of order) {
    const node = byId.get(id) as DepNode;
    const own = now.get(id) as Dated;
    const next = node.leaf && own.start && own.end ? laterSpan(node, { start: own.start, end: own.end }, (other) => now.get(other), cal) : null;
    if (!next) continue;
    now.set(id, next);
    moved.set(id, next);
  }
  return { status: moved.size ? 'changed' : 'unchanged', dates: moved };
}

/** What one link looks like typed: the predecessor's row number, the type (left out for a plain finish-to-start), and the lag with its sign («3», «3FS+2», «5SS−1»). */
export const formatLink = (num: string | number, type: DependencyType, lag: number): string => `${num}${type === 'FS' && lag === 0 ? '' : type}${lag > 0 ? `+${lag}` : lag < 0 ? `−${-lag}` : ''}`;

const LAG_TEXT = /^[+-]\d{1,3}$/;

/** One typed link split into its WBS number, type and lag, or null when it cannot be read («3FS+2» → 3, FS, +2). */
function splitLink(piece: string): { wbs: string; type: DependencyType; lag: number } | null {
  const text = piece.replace(/\s+/g, '').replace(/[−–]/g, '-').replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632)).toUpperCase();
  const cut = text.search(/[^\d.]/);
  const wbs = cut < 0 ? text : text.slice(0, cut);
  let rest = cut < 0 ? '' : text.slice(cut);
  let type: DependencyType = 'FS';
  if (/^(FS|SS|FF|SF)/.test(rest)) {
    type = rest.slice(0, 2) as DependencyType;
    rest = rest.slice(2);
  }
  if (!wbs || (rest && !LAG_TEXT.test(rest))) return null;
  return { wbs, type, lag: rest ? Number(rest) : 0 };
}

/** Reads «3FS+2, 4.1SS» into links; a number alone is FS. `wbsToId` says which row a WBS number is. Returns the first piece it cannot read. */
export function parseLinks(text: string, wbsToId: ReadonlyMap<string, string>): { links: Link[] } | { bad: string } {
  const links: Link[] = [];
  for (const piece of text.split(/[,;،]/).map((x) => x.trim()).filter(Boolean)) {
    const parts = splitLink(piece);
    const pred = parts ? wbsToId.get(parts.wbs) : undefined;
    if (!parts || !pred) return { bad: piece };
    links.push({ pred, type: parts.type, lag: parts.lag });
  }
  return { links };
}

export interface AutoItem {
  id: string;
  level: number;
  /** Duration in days (a row with nothing under it). */
  days: number;
  leaf: boolean;
  parent: number | null;
  links: Link[];
  notBefore?: string | null;
}

/** Splits `total` days over the durations in proportion to them, each at least a day, summing to `total` when it can (largest remainders first). */
export function distributeDays(days: number[], total: number): number[] {
  if (days.length === 0) return [];
  if (total <= days.length) return days.map(() => 1);
  const sum = days.reduce((a, b) => a + b, 0) || days.length;
  const exact = days.map((d) => ((d || 1) * total) / sum);
  const out = exact.map((x) => Math.max(1, Math.floor(x)));
  let left = total - out.reduce((a, b) => a + b, 0);
  const byRemainder = exact.map((x, i) => ({ i, r: x - Math.floor(x) })).sort((a, b) => b.r - a.r);
  for (let k = 0; left > 0 && byRemainder.length; k = (k + 1) % byRemainder.length, left -= 1) out[(byRemainder[k] as { i: number }).i] = (out[(byRemainder[k] as { i: number }).i] as number) + 1;
  return out;
}

type Span = { start: string; end: string };

/** The earliest start and latest end of some spans. */
const mergeSpans = (spans: Span[]): Span => ({ start: spans.map((s) => s.start).sort()[0] as string, end: spans.map((s) => s.end).sort().at(-1) as string });

/** Dates from the project start, the durations and the links: an activity with no link starts the day after the one before it in its group (stages and deliverables start together with the project), with links it starts at the latest of what they allow, and nothing starts before the project. Null when the links go in a circle. */
export function autoDates(items: AutoItem[], projectStart: string, cal: WorkCalendar = EVERY_DAY): Map<string, { start: string; end: string }> | null {
  const index = new Map(items.map((it, i) => [it.id, i]));
  const before = items.map((it, i) => {
    for (let j = i - 1; j >= 0; j -= 1) if ((items[j] as AutoItem).parent === it.parent) return j;
    return null;
  });
  const memo = new Map<number, { start: string; end: string }>();
  const visiting = new Set<number>();
  let circle = false;
  const anchor = (i: number): string => {
    const it = items[i] as AutoItem;
    const b = before[i];
    if (b !== null && b !== undefined && it.level >= 2) return cal.at(cal.after(resolve(b).end));
    return it.parent === null ? cal.at(cal.first(projectStart)) : anchor(it.parent);
  };
  const resolve = (i: number): { start: string; end: string } => {
    const known = memo.get(i);
    if (known) return known;
    if (visiting.has(i)) { circle = true; return { start: projectStart, end: projectStart }; }
    visiting.add(i);
    const it = items[i] as AutoItem;
    const kids = items.flatMap((k, j) => (k.parent === i ? [j] : []));
    let out: { start: string; end: string };
    if (!it.leaf && kids.length > 0) {
      out = mergeSpans(kids.map(resolve));
    } else {
      const days = Math.max(1, it.days);
      const need = it.links.flatMap((l) => {
        const p = index.get(l.pred);
        return p === undefined ? [] : [earliestStart(l, resolve(p), days, cal)];
      });
      const start = [anchor(i), cal.at(cal.first(projectStart)), ...need, ...(it.notBefore ? [cal.at(cal.first(it.notBefore))] : [])].reduce((a, b) => (b > a ? b : a));
      out = { start, end: cal.finish(start, days) };
    }
    visiting.delete(i);
    return memo.set(i, out).get(i) as Span;
  };
  items.forEach((_, i) => resolve(i));
  return circle ? null : new Map(items.map((it, i) => [it.id, memo.get(i) as { start: string; end: string }]));
}

/** «Fit to project end»: every duration scaled by one ratio so a plan of `planDays` days spans `projectDays`, each at least a day. */
export const fitDurations = (days: number[], planDays: number, projectDays: number): number[] => days.map((d) => Math.max(1, Math.round((d * projectDays) / Math.max(1, planDays))));
