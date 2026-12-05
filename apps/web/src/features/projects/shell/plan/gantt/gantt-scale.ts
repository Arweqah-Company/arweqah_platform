import { addDays, DEFAULT_CALENDAR, lowerBound, type PlanCalendarInput } from '@arweqah-platform/shared';

export const GANTT_SCALES = ['day', 'week', 'month', 'quarter'] as const;
export type GanttScale = (typeof GANTT_SCALES)[number];

/** Pixels a drawn day takes at each zoom. */
export const PX_PER_DAY: Record<GanttScale, number> = { day: 28, week: 12, month: 4, quarter: 1.5 };

export interface Tick {
  label: string;
  x: number;
  width: number;
}

export interface Timeline {
  /** The first day drawn. */
  start: string;
  /** How many days are drawn: the working weekdays only (the weekly days off are not on the chart). */
  days: number;
  width: number;
  perDay: number;
  /** Where a date's column starts (a date on a day off sits at the next drawn day). */
  x: (date: string) => number;
  /** Where the work that ends on `date` stops (the right edge of its column). */
  xEnd: (date: string) => number;
  /** The left edge of each holiday column. */
  holidays: number[];
  top: Tick[];
  bottom: Tick[];
  /** The drawn day under a pixel position (before the first or after the last: the nearest drawn day). */
  dateAt: (px: number) => string;
}

const DAY_MS = 86_400_000;
const dayNumber = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / DAY_MS;
const dayOfWeek = (iso: string) => new Date(`${iso}T00:00:00Z`).getUTCDay();
const monthStart = (iso: string) => `${iso.slice(0, 7)}-01`;

interface Base {
  start: string;
  end: string;
  perDay: number;
  /** Drawn columns before a date. */
  index: (iso: string) => number;
}

/** Walks from `from` to the end of the timeline making a tick each time `next` gives the following boundary; a tick spans the drawn days inside it (none = no tick). */
function ticks(base: Base, from: string, next: (iso: string) => string, label: (iso: string) => string): Tick[] {
  const out: Tick[] = [];
  for (let at = from; at < base.end; at = next(at)) {
    const left = at > base.start ? at : base.start;
    const right = next(at) < base.end ? next(at) : base.end;
    const width = (base.index(right) - base.index(left)) * base.perDay;
    if (width > 0) out.push({ label: label(at), x: base.index(left) * base.perDay, width });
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

/** The time axis for dates between `first` and `last` (with a week of room each side) at a zoom: a top band (months, or years when zoomed out) and a bottom band (days, weeks starting on Sunday, months or quarters). Only the project's working weekdays are drawn; labels are numbers (`2026-12`, `Q4`), never month names. */
export interface Axis {
  calendar?: PlanCalendarInput;
  /** At least this wide: the zoom grows until the chart fills the room it has. */
  minWidth?: number;
}

export function buildTimeline(first: string, last: string, scale: GanttScale, axis: Axis = {}): Timeline {
  const calendar = axis.calendar ?? DEFAULT_CALENDAR;
  const start = addDays(first, -7 - dayOfWeek(addDays(first, -7)));
  const end = addDays(last, 8);
  const shown: number[] = [];
  for (let d = dayNumber(start); d < dayNumber(end); d += 1) if (calendar.workDays.includes(new Date(d * DAY_MS).getUTCDay())) shown.push(d);
  const perDay = Math.max(PX_PER_DAY[scale], (axis.minWidth ?? 0) / Math.max(1, shown.length));
  const index = (iso: string) => lowerBound(shown, dayNumber(iso));
  const base: Base = { start, end, perDay, index };
  const yearFrom = `${start.slice(0, 4)}-01-01`;
  const top = scale === 'month' || scale === 'quarter' ? ticks(base, yearFrom, nextYear, (d) => d.slice(0, 4)) : ticks(base, monthStart(start), nextMonth, (d) => d.slice(0, 7));
  const bottom = {
    day: () => ticks(base, start, (d) => addDays(d, 1), (d) => String(Number(d.slice(8)))),
    week: () => ticks(base, start, (d) => addDays(d, 7), (d) => String(Number(d.slice(8)))),
    month: () => ticks(base, monthStart(start), nextMonth, (d) => d.slice(5, 7)),
    quarter: () => ticks(base, quarterStart(start), nextQuarter, (d) => `Q${Math.floor(Number(d.slice(5, 7)) / 3) + 1}`),
  }[scale]();
  const holidays = calendar.holidays.map((h) => h.day).filter((d) => shown.includes(dayNumber(d))).map((d) => index(d) * perDay);
  return { start, days: shown.length, width: shown.length * perDay, perDay, dateAt: (px) => new Date((shown[Math.max(0, Math.min(shown.length - 1, Math.floor(px / perDay)))] as number) * DAY_MS).toISOString().slice(0, 10), x: (date) => index(date) * perDay, xEnd: (date) => index(addDays(date, 1)) * perDay, holidays, top, bottom };
}
