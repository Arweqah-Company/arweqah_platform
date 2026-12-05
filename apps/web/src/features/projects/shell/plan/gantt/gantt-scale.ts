import { addDays, spanDays } from '@arweqah-platform/shared';

export const GANTT_SCALES = ['day', 'week', 'month', 'quarter'] as const;
export type GanttScale = (typeof GANTT_SCALES)[number];

/** Pixels a day takes at each zoom. */
export const PX_PER_DAY: Record<GanttScale, number> = { day: 28, week: 9, month: 3, quarter: 1 };

export interface Tick {
  label: string;
  x: number;
  width: number;
}

export interface Timeline {
  /** The first day drawn. */
  start: string;
  days: number;
  width: number;
  perDay: number;
  x: (date: string) => number;
  top: Tick[];
  bottom: Tick[];
}

const dayOfWeek = (iso: string) => new Date(`${iso}T00:00:00Z`).getUTCDay();
const monthStart = (iso: string) => `${iso.slice(0, 7)}-01`;

/** Walks from `start` to the end of the timeline making a tick each time `next` gives the following boundary. */
function ticks(timeline: { start: string; days: number; perDay: number }, from: string, next: (iso: string) => string, label: (iso: string) => string): Tick[] {
  const out: Tick[] = [];
  const end = addDays(timeline.start, timeline.days);
  for (let at = from; at < end; at = next(at)) {
    const left = at > timeline.start ? at : timeline.start;
    const right = next(at) < end ? next(at) : end;
    out.push({ label: label(at), x: (spanDays(timeline.start, left) - 1) * timeline.perDay, width: (spanDays(left, right) - 1) * timeline.perDay });
  }
  return out;
}

const nextMonth = (iso: string) => {
  const d = new Date(`${monthStart(iso)}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + 1);
  return d.toISOString().slice(0, 10);
};
const nextQuarter = (iso: string) => {
  const d = new Date(`${monthStart(iso)}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + 3 - (d.getUTCMonth() % 3));
  return d.toISOString().slice(0, 10);
};
const quarterStart = (iso: string) => {
  const d = new Date(`${monthStart(iso)}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() - (d.getUTCMonth() % 3));
  return d.toISOString().slice(0, 10);
};
const nextYear = (iso: string) => `${Number(iso.slice(0, 4)) + 1}-01-01`;

/** The time axis for dates between `first` and `last` (with a week of room each side) at a zoom: a top band (months, or years when zoomed out) and a bottom band (days, weeks starting on Sunday, months or quarters). Labels are numbers (`2026-12`, `Q4`), never month names. */
export function buildTimeline(first: string, last: string, scale: GanttScale): Timeline {
  const start = addDays(first, -7 - dayOfWeek(addDays(first, -7)));
  const days = spanDays(start, addDays(last, 7));
  const perDay = PX_PER_DAY[scale];
  const base = { start, days, perDay };
  const weekFrom = start;
  const yearFrom = `${start.slice(0, 4)}-01-01`;
  const top = scale === 'month' || scale === 'quarter' ? ticks(base, yearFrom, nextYear, (d) => d.slice(0, 4)) : ticks(base, monthStart(start), nextMonth, (d) => d.slice(0, 7));
  const bottom = {
    day: () => ticks(base, start, (d) => addDays(d, 1), (d) => String(Number(d.slice(8)))),
    week: () => ticks(base, weekFrom, (d) => addDays(d, 7), (d) => String(Number(d.slice(8)))),
    month: () => ticks(base, monthStart(start), nextMonth, (d) => d.slice(5, 7)),
    quarter: () => ticks(base, quarterStart(start), nextQuarter, (d) => `Q${Math.floor(Number(d.slice(5, 7)) / 3) + 1}`),
  }[scale]();
  return { ...base, width: days * perDay, x: (date) => (spanDays(start, date) - 1) * perDay, top, bottom };
}
