import type { PaymentDto } from '@arweqah-platform/shared';
import { matchesText } from '@/shared/lib/text-match';

export interface PaymentFilters {
  q?: string;
  status?: string;
}

/** The payments the search and the status filter leave: the search looks in the name and the codes of the deliverables. */
export function filterPayments(rows: PaymentDto[], f: PaymentFilters): PaymentDto[] {
  return rows.filter((p) => (!f.status || (f.status === 'late') === p.late) && matchesText([p.name, ...p.deliverables.map((d) => d.code)], f.q ?? ''));
}

/** A row of the edit form: a payment as the person types it. */
export interface PaymentRow {
  key: string;
  id?: string;
  name: string;
  percent: string;
  dueOn: string;
  deliverableIds: string[];
}

export const blankRow = (key: string): PaymentRow => ({ key, name: '', percent: '', dueOn: '', deliverableIds: [] });
export const rowOf = (p: PaymentDto): PaymentRow => ({ key: p.id, id: p.id, name: p.name, percent: String(p.percent), dueOn: p.dueOn ?? '', deliverableIds: p.deliverables.map((d) => d.id) });

const share = (r: PaymentRow): number => Number(r.percent);
export const rowValid = (r: PaymentRow): boolean => r.name.trim().length > 0 && Number.isFinite(share(r)) && share(r) > 0 && share(r) <= 100 && (r.dueOn === '' || /^\d{4}-\d{2}-\d{2}$/.test(r.dueOn));
export const rowsTotal = (rows: PaymentRow[]): number => Math.round(rows.reduce((a, r) => a + (Number.isFinite(share(r)) ? share(r) : 0), 0) * 100) / 100;

export const toInput = (rows: PaymentRow[]) => ({ payments: rows.map((r) => ({ ...(r.id ? { id: r.id } : {}), name: r.name.trim(), percent: share(r), dueOn: r.dueOn || null, deliverableIds: r.deliverableIds })) });
