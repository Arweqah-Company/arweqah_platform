import type { PaymentForecastMonth } from '@arweqah-platform/shared';

const round = (n: number) => Math.round(n * 100) / 100;

/** A payment's amount before tax, worked out from a share of the contract value (only for a payment saved by percent before FR-287). */
export const paymentAmount = (contractValue: number, percent: number): number => round((contractValue * percent) / 100);

/** What a payment is worth: the amount written (FR-287), or the share of the contract value for an old one that has none. */
export const amountOf = (contractValue: number | null | undefined, payment: { amount: number | null; percent: number }): number => payment.amount ?? paymentAmount(contractValue ?? 0, payment.percent);

/** The share of the contract value an amount is, two decimals (0 for a contract with no value). */
export const percentOf = (contractValue: number, amount: number): number => (contractValue > 0 ? round((amount * 100) / contractValue) : 0);

/** The sum of the amounts, to the halala. */
export const totalAmount = (amounts: number[]): number => round(amounts.reduce((a, n) => a + n, 0));

export const monthOf = (day: string): string => day.slice(0, 7);

export const addMonths = (month: string, n: number): string => {
  const total = Number(month.slice(0, 4)) * 12 + (Number(month.slice(5, 7)) - 1) + n;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`;
};

/** A payment whose due date has passed is late (until collection is tracked in the billing path, nothing is collected yet). */
export const isLate = (dueOn: string | null, today: string): boolean => dueOn !== null && dueOn < today;

/** Planned collection by due month, and expected: a late payment is expected two months after its due month (the design's rule). Months run from the first to the last used. */
export function forecast(rows: { amount: number; dueOn: string | null; late: boolean }[]): PaymentForecastMonth[] {
  const dated = rows.filter((r): r is { amount: number; dueOn: string; late: boolean } => r.dueOn !== null);
  if (dated.length === 0) return [];
  const planned = new Map<string, number>();
  const expected = new Map<string, number>();
  for (const r of dated) {
    const due = monthOf(r.dueOn);
    planned.set(due, (planned.get(due) ?? 0) + r.amount);
    const at = r.late ? addMonths(due, 2) : due;
    expected.set(at, (expected.get(at) ?? 0) + r.amount);
  }
  const months = [...planned.keys(), ...expected.keys()].sort();
  const first = months[0] as string;
  const last = months[months.length - 1] as string;
  const out: PaymentForecastMonth[] = [];
  for (let m = first; m <= last; m = addMonths(m, 1)) out.push({ month: m, planned: round(planned.get(m) ?? 0), expected: round(expected.get(m) ?? 0) });
  return out;
}
