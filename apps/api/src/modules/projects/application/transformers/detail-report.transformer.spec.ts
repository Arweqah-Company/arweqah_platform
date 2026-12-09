import { describe, expect, it } from 'vitest';
import { costsDetail, paymentsDetail, statusDetail } from './detail-report.transformer';

describe('detailed report tables (FR-276)', () => {
  it('counts the days a deliverable is late, and none for one that is done or not yet due', () => {
    const rows = statusDetail([{ code: '1', name: 'أ', progress: 40, start: '2026-11-01', end: '2026-11-10' }, { code: '2', name: 'ب', progress: 100, start: '2026-11-01', end: '2026-11-10' }, { code: '3', name: 'ج', progress: 0, start: '2026-12-20', end: '2026-12-30' }], '2026-11-15').rows;
    expect(rows.map((r) => r.daysLate)).toEqual([5, 0, 0]);
  });

  it('totals the costs', () => {
    const line = (planned: number, spent: number) => ({ deliverableCode: '1', deliverableName: 'أ', itemName: 'ب', planned, spent, remaining: planned - spent }) as never;
    expect(costsDetail([line(100, 30), line(50, 0)]).totals).toMatchObject({ planned: 150, spent: 30, remaining: 120 });
  });

  it('keeps a payment amount hidden as null and totals the shares', () => {
    const pay = (percent: number) => ({ name: 'د', percent, amount: null, dueOn: null, late: false, billing: { current: 'deliv' } }) as never;
    expect(paymentsDetail([pay(40), pay(60)]).totals).toMatchObject({ percent: 100, amount: null });
  });
});
