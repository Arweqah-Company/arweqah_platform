import type { DetailCell, DetailedReportDto } from '@arweqah-platform/shared';
import { formatDate } from '@/shared/lib/format-date';
import { formatNumber } from '@/shared/lib/format-number';

/** The columns a person may narrow a detailed report by: the value is one of a few words. */
export const DETAIL_FILTER_COLUMNS = ['grade', 'status', 'shared', 'late', 'step'] as const;
const DATE_COLUMNS = new Set(['start', 'end', 'dueOn']);
const MONEY_OR_COUNT = new Set(['progress', 'planned', 'daysLate', 'percent', 'amount', 'remaining', 'spent', 'probability', 'impact', 'severity']);

/** A cell as text for the screen and the file: dates one way, numbers one way, words by the caller's `word`. */
export function detailText(column: string, cell: DetailCell, word: (column: string, value: string) => string): string {
  if (cell === null || cell === '') return '—';
  if (DATE_COLUMNS.has(column)) return formatDate(String(cell));
  if (typeof cell === 'number' || MONEY_OR_COUNT.has(column)) return formatNumber(Number(cell));
  return (DETAIL_FILTER_COLUMNS as readonly string[]).includes(column) ? word(column, String(cell)) : String(cell);
}

/** The rows that match the search box and every filter. */
export function narrowDetail(report: DetailedReportDto, term: string, filters: Record<string, string>): DetailedReportDto['rows'] {
  const needle = term.trim().toLowerCase();
  return report.rows.filter((row) => (!needle || Object.values(row).some((v) => String(v ?? '').toLowerCase().includes(needle))) && Object.entries(filters).every(([column, value]) => !value || String(row[column]) === value));
}
