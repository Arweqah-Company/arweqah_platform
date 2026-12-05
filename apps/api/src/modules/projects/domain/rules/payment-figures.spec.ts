import { describe, expect, it } from 'vitest';
import { addMonths, forecast, isLate, paymentAmount, totalPercent } from './payment-figures';

describe('payment figures (FR-271)', () => {
  it('takes the amount from the contract value and sums the shares', () => {
    expect(paymentAmount(10000, 25)).toBe(2500);
    expect(totalPercent([{ percent: 33.33 }, { percent: 66.67 }])).toBe(100);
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
