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
  /** The amount before tax, as typed (FR-287); the share of the contract is worked out from it. */
  amount: string;
  dueOn: string;
  deliverableIds: string[];
}

export const blankRow = (key: string): PaymentRow => ({ key, name: '', amount: '', dueOn: '', deliverableIds: [] });
export const rowOf = (p: PaymentDto): PaymentRow => ({ key: p.id, id: p.id, name: p.name, amount: p.amount === null ? '' : String(p.amount), dueOn: p.dueOn ?? '', deliverableIds: p.deliverables.map((d) => d.id) });

export const amountOfRow = (r: PaymentRow): number => Number(r.amount);
const cents = (n: number): number => Math.round(n * 100);
/** A positive amount with at most two decimals (the API takes the same). */
export const amountValid = (r: PaymentRow): boolean => r.amount.trim() !== '' && Number.isFinite(amountOfRow(r)) && amountOfRow(r) > 0 && Math.abs(amountOfRow(r) * 100 - cents(amountOfRow(r))) < 1e-6;
export const rowValid = (r: PaymentRow): boolean => r.name.trim().length > 0 && amountValid(r) && (r.dueOn === '' || /^\d{4}-\d{2}-\d{2}$/.test(r.dueOn));
export const rowsTotal = (rows: PaymentRow[]): number => rows.reduce((a, r) => a + (Number.isFinite(amountOfRow(r)) ? cents(amountOfRow(r)) : 0), 0) / 100;

/** How the payments added up stand against the contract value, to the halala: complete, still short by `gap`, or over by `gap`. */
export function standing(total: number, contractValue: number): { state: 'complete' | 'short' | 'over'; gap: number } {
  const gap = (cents(contractValue) - cents(total)) / 100;
  return { state: gap === 0 ? 'complete' : gap > 0 ? 'short' : 'over', gap: Math.abs(gap) };
}

/** The share of the contract an amount is, two decimals (shown beside the amount field, read only). */
export const percentText = (contractValue: number, amount: number): string => (contractValue > 0 && Number.isFinite(amount) ? String(Math.round((amount * 10000) / contractValue) / 100) : '—');

export const toInput = (rows: PaymentRow[]) => ({ payments: rows.map((r) => ({ ...(r.id ? { id: r.id } : {}), name: r.name.trim(), amount: amountOfRow(r), dueOn: r.dueOn || null, deliverableIds: r.deliverableIds })) });
