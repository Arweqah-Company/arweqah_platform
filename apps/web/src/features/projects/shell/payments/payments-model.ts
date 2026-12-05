import { changeRequestCode, type ChangeRequestDto, type ChangeStatus } from '@arweqah-platform/shared';
import { matchesText } from '@/shared/lib/text-match';

export const STATUS_TONE: Record<ChangeStatus, 'neutral' | 'info' | 'success' | 'danger'> = { draft: 'neutral', sent: 'info', approved: 'success', rejected: 'danger' };

export interface ChangeFilters {
  q?: string;
  status?: string;
  category?: string;
}

/** The change requests the search and the filters leave: the search looks in the number, the title and the description. */
export function filterChanges(rows: ChangeRequestDto[], f: ChangeFilters): ChangeRequestDto[] {
  return rows.filter((c) => (!f.status || c.status === f.status) && (!f.category || c.category === f.category) && matchesText([changeRequestCode(c.seq), c.title, c.description], f.q ?? ''));
}

/** A signed number: `+1,000` for a raise, `−200` for a cut, `0` for none. */
export function signed(n: number | null, format: (v: number) => string): string {
  if (n === null) return '—';
  return n > 0 ? `+${format(n)}` : n < 0 ? `−${format(-n)}` : format(0);
}
