/** A day has 24 hours: the API refuses one time entry above it (`timeEntrySchema`), so the screen says so before sending. */
export const DAY_MINUTES = 1440;

/** One box for the time: hours as «2» or «1.5», or hours and minutes as «1:30» (FR-300); Arabic digits are accepted. Null = not a time. */
export function parseDuration(text: string): number | null {
  const plain = text.trim().replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x660)).replace('\u066b', '.').replace(',', '.');
  const clock = /^(\d+):([0-5]?\d)$/.exec(plain);
  if (clock) return Number(clock[1]) * 60 + Number(clock[2]);
  return /^\d+(\.\d+)?$/.test(plain) ? Math.round(Number(plain) * 60) : null;
}

/** A day's time as typed in a box; empty = no time. `problem` is a `time.errors` key. */
export function readDayTime(text: string): { minutes: number; problem: null } | { minutes: null; problem: 'format' | 'tooLong' } {
  const minutes = text.trim() ? parseDuration(text) : 0;
  if (minutes === null) return { minutes: null, problem: 'format' };
  return minutes > DAY_MINUTES ? { minutes: null, problem: 'tooLong' } : { minutes, problem: null };
}

/** «1:30» for 90 minutes. */
export const clockText = (minutes: number): string => `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;
