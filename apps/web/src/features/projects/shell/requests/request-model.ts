import { projectRequestCode, projectRequestColumn, type ProjectRequestDto, type ProjectRequestPriority } from '@arweqah-platform/shared';
import { formatDateTime } from '@/shared/lib/format-date';

/** The badge tone of a priority (never colour alone: the word is always beside it). */
export const PRIORITY_TONE: Record<ProjectRequestPriority, 'danger' | 'warning' | 'neutral'> = { high: 'danger', medium: 'warning', low: 'neutral', none: 'neutral' };

export const requestColumn = (r: ProjectRequestDto) => projectRequestColumn(r);

/** The «ط-001» code and the title, what a search matches. */
export const requestText = (r: ProjectRequestDto): string => `${projectRequestCode(r.seq)} ${r.title} ${r.description}`.toLowerCase();

export interface RequestFilter {
  q: string;
  origin?: string;
  priority?: string;
  type?: string;
  holder?: string;
}

const FIELDS = ['origin', 'priority', 'type'] as const;

/** A request passes when it holds the search text and matches each chosen filter (`holder` «none» = nobody, a closed request). */
const passes = (r: ProjectRequestDto, f: RequestFilter, term: string): boolean => {
  if (term && !requestText(r).includes(term)) return false;
  if (f.holder && (r.holder ?? 'none') !== f.holder) return false;
  return FIELDS.every((k) => !f[k] || r[k] === f[k]);
};

export const filterRequests = (rows: ProjectRequestDto[], f: RequestFilter): ProjectRequestDto[] => rows.filter((r) => passes(r, f, f.q.trim().toLowerCase()));

/** Local due date and time (`2026-12-01`, `14:30`) of a stored moment, in Riyadh time. */
export function splitDue(iso: string): { date: string; time: string } {
  const [date = '', time = ''] = formatDateTime(iso, true).split(' ');
  return { date, time };
}

/** A date box and a time box (Riyadh time) back to the moment the API stores. */
export const dueIso = (date: string, time: string): string => new Date(`${date}T${time}:00+03:00`).toISOString();

export const validTime = (time: string): boolean => /^([01]\d|2[0-3]):[0-5]\d$/.test(time);

/** A request that is still open and past its due moment. */
export const isOverdue = (r: ProjectRequestDto, now: number = Date.now()): boolean => r.holder !== null && Date.parse(r.dueAt) < now;

/** The name of a person in the language of the screen (Arabic first when the other is missing). */
export const personName = (p: { nameAr: string; nameEn: string } | null, lang: string): string => (p ? (lang === 'ar' ? p.nameAr : p.nameEn) || p.nameAr : '');
