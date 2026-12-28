import { useTranslation } from 'react-i18next';

const DAY = 86_400_000;
const at = (day: string) => Date.parse(`${day}T00:00:00Z`);

export const addDays = (day: string, n: number): string => new Date(at(day) + n * DAY).toISOString().slice(0, 10);
/** A date inside an Arabic sentence, kept left to right (`2026-12-01`, never reordered). */
export const ltr = (text: string): string => `\u2066${text}\u2069`;
/** 0 = Sunday. */
export const weekdayOf = (day: string): number => new Date(at(day)).getUTCDay();
export const weekStart = (day: string): string => addDays(day, -weekdayOf(day));
export const monthStart = (day: string): string => `${day.slice(0, 7)}-01`;
export const addMonths = (day: string, n: number): string => {
  const date = new Date(at(monthStart(day)));
  date.setUTCMonth(date.getUTCMonth() + n);
  return date.toISOString().slice(0, 10);
};
export const monthDays = (first: string): string[] => {
  const count = (at(addMonths(first, 1)) - at(first)) / DAY;
  return Array.from({ length: count }, (_, i) => addDays(first, i));
};

export function useWeekdays(): string[] {
  const { t } = useTranslation('tasks');
  return [0, 1, 2, 3, 4, 5, 6].map((i) => t(`hours.weekdays.${i}`));
}
