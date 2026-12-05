/** The working-days calendar of a project: which weekdays are worked and which dates are holidays. Durations, lags and float count working days only; dates already typed stay on their days. Everything is worked out on the index of a working day so «the day after» and «two days later» skip the weekend and the holidays. */
const DAY_MS = 86_400_000;
const dayNumber = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / DAY_MS;
const dayIso = (n: number) => new Date(n * DAY_MS).toISOString().slice(0, 10);

/** Sunday to Thursday (`Date#getUTCDay` numbers: 0 = Sunday). */
export const DEFAULT_WORK_DAYS: readonly number[] = [0, 1, 2, 3, 4];

export interface PlanCalendarInput {
  workDays: readonly number[];
  holidays: readonly { day: string; name: string }[];
}

export const DEFAULT_CALENDAR: PlanCalendarInput = { workDays: DEFAULT_WORK_DAYS, holidays: [] };

export interface WorkCalendar {
  isWorking(iso: string): boolean;
  /** The index of the first working day on or after `iso`. */
  first(iso: string): number;
  /** The index just after the last working day on or before `iso` (the exclusive finish of work that ends on `iso`). */
  after(iso: string): number;
  /** The date of a working-day index. */
  at(index: number): string;
  /** Working days in [start, end]. */
  span(start: string, end: string): number;
  /** The working day `n` working days from the first one on or after `iso` (negative goes back). */
  shift(iso: string, n: number): string;
  /** The finish of `n` working days (at least one) that start on `iso`. */
  finish(iso: string, n: number): string;
}

/** Every day works: the calendar-days behaviour (used where no calendar is known). */
export const EVERY_DAY: WorkCalendar = {
  isWorking: () => true,
  first: (iso) => dayNumber(iso),
  after: (iso) => dayNumber(iso) + 1,
  at: (index) => dayIso(index),
  span: (start, end) => dayNumber(end) - dayNumber(start) + 1,
  shift: (iso, n) => dayIso(dayNumber(iso) + n),
  finish: (iso, n) => dayIso(dayNumber(iso) + Math.max(1, n) - 1),
};

const FROM = Date.UTC(2020, 0, 1) / DAY_MS;
const TO = Date.UTC(2040, 11, 31) / DAY_MS;

/** The first position in a sorted list whose value is not below the target. */
export const lowerBound = (list: number[], target: number): number => {
  let lo = 0;
  let hi = list.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if ((list[mid] as number) < target) lo = mid + 1;
    else hi = mid;
  }
  return lo;
};

/** A calendar from its settings. A calendar with no working weekday would loop for ever, so it falls back to the default. */
export function workCalendar(input: PlanCalendarInput): WorkCalendar {
  const work = input.workDays.length ? input.workDays : DEFAULT_WORK_DAYS;
  const holidays = new Set(input.holidays.map((h) => h.day));
  const isWorking = (iso: string) => work.includes(new Date(`${iso}T00:00:00Z`).getUTCDay()) && !holidays.has(iso);
  const days: number[] = [];
  for (let d = FROM; d <= TO; d += 1) if (isWorking(dayIso(d))) days.push(d);
  const at = (index: number) => dayIso(days[Math.max(0, Math.min(days.length - 1, index))] as number);
  const first = (iso: string) => lowerBound(days, dayNumber(iso));
  const after = (iso: string) => lowerBound(days, dayNumber(iso) + 1);
  return {
    isWorking, first, after, at,
    span: (start, end) => Math.max(0, after(end) - first(start)),
    shift: (iso, n) => at(first(iso) + n),
    finish: (iso, n) => at(first(iso) + Math.max(1, n) - 1),
  };
}

export type CalendarProblemCode = 'PLAN_CAL_HOLIDAY_WEEKEND' | 'PLAN_CAL_HOLIDAY_DUP';

/** What is wrong with a calendar being saved: a holiday on a weekly day off (it changes nothing), or the same date twice. `row` is the holiday's position. */
export function calendarProblem(input: PlanCalendarInput): { code: CalendarProblemCode; row: number } | null {
  const seen = new Set<string>();
  for (const [row, h] of input.holidays.entries()) {
    if (!input.workDays.includes(new Date(`${h.day}T00:00:00Z`).getUTCDay())) return { code: 'PLAN_CAL_HOLIDAY_WEEKEND', row };
    if (seen.has(h.day)) return { code: 'PLAN_CAL_HOLIDAY_DUP', row };
    seen.add(h.day);
  }
  return null;
}

/** The same working days and the same holidays, whatever the order. */
export function sameCalendar(a: PlanCalendarInput, b: PlanCalendarInput): boolean {
  const days = (c: PlanCalendarInput) => [...c.workDays].sort().join(',');
  const hols = (c: PlanCalendarInput) => c.holidays.map((h) => `${h.day}|${h.name}`).sort().join(',');
  return days(a) === days(b) && hols(a) === hols(b);
}

export type StartProblemCode = 'PLAN_START_NOT_WORKDAY' | 'PLAN_START_AFTER_ACTUAL';

/** What is wrong with a new project start: it must be a working day of the calendar, and not after the first actual start already in the plan. */
export function startProblem(start: string, actualStarts: readonly (string | null)[], input: PlanCalendarInput): StartProblemCode | null {
  if (!workCalendar(input).isWorking(start)) return 'PLAN_START_NOT_WORKDAY';
  const first = actualStarts.filter((d): d is string => !!d).sort()[0];
  return first && start > first ? 'PLAN_START_AFTER_ACTUAL' : null;
}
