import { describe, expect, it } from 'vitest';
import { addMonths, amountOf, forecast, isLate, paymentAmount, percentOf, totalAmount } from './payment-figures';

describe('payment figures (FR-271, FR-287)', () => {
  it('takes the amount from the contract value for a payment saved by percent, and keeps the written amount otherwise', () => {
    expect(paymentAmount(10000, 25)).toBe(2500);
    expect(amountOf(10000, { amount: null, percent: 25 })).toBe(2500);
    expect(amountOf(10000, { amount: 3333.33, percent: 33.33 })).toBe(3333.33);
  });

  it('FR-287: three payments of 33,333.33 + 33,333.33 + 33,333.34 on 100,000 add up to the contract value exactly, though their shares do not', () => {
    const amounts = [33333.33, 33333.33, 33333.34];
    expect(totalAmount(amounts)).toBe(100000);
    expect(percentOf(100000, totalAmount(amounts))).toBe(100);
    expect(amounts.map((a) => percentOf(100000, a))).toEqual([33.33, 33.33, 33.33]);
    expect(percentOf(0, 10)).toBe(0);
  });

  it('counts a payment late once its date has passed', () => {
    expect(isLate('2026-12-01', '2026-12-05')).toBe(true);
    expect(isLate('2026-12-05', '2026-12-05')).toBe(false);
    expect(isLate(null, '2026-12-05')).toBe(false);
  });

  it('moves months across the year end', () => {
    expect(addMonths('2026-11', 2)).toBe('2027-01');
    expect(addMonths('2026-12', 1)).toBe('2027-01');
  });

  it('plans by due month and expects a late payment two months after it, filling the months between', () => {
    const rows = [{ amount: 100, dueOn: '2026-11-10', late: true }, { amount: 50, dueOn: '2027-01-05', late: false }];
    expect(forecast(rows)).toEqual([
      { month: '2026-11', planned: 100, expected: 0 },
      { month: '2026-12', planned: 0, expected: 0 },
      { month: '2027-01', planned: 50, expected: 150 },
    ]);
    expect(forecast([])).toEqual([]);
  });
});
