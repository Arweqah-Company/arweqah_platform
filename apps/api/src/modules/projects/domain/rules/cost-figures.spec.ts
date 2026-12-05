import { describe, expect, it } from 'vitest';
import { costFigures, costMonths, remainingOf, type FigureLine } from './cost-figures';

const line = (stage: FigureLine['stage'], planned: number, spent: number | null = null, expectedOn: string | null = null): FigureLine => ({ stage, planned, spent, expectedOn });

describe('cost figures (FR-270)', () => {
  const lines = [line('planned', 100), line('due', 50), line('spent', 200, 180), line('unsettled', 40, 40), line('cancelled', 999)];

  it('leaves the cancelled line out of the budget and the expected', () => {
    expect(costFigures(lines, null)).toMatchObject({ budget: 390, spent: 220, due: 50, plannedOnly: 100, expected: 370, remaining: 170, contractValue: null, margin: null });
  });

  it('turns the budget to before-tax for the margin', () => {
    expect(costFigures([line('planned', 115)], { value: 1000, vatPercent: 15 }).margin).toBe(900);
  });

  it('a cancelled line has nothing remaining; a spent one has its planned minus spent', () => {
    expect(remainingOf(line('cancelled', 10))).toBe(0);
    expect(remainingOf(line('spent', 200, 180))).toBe(20);
  });

  it('groups by month and ignores cancelled and undated lines', () => {
    const months = costMonths([line('planned', 10, null, '2026-12-05'), line('due', 5, null, '2026-12-20'), line('spent', 9, 8, '2027-01-02'), line('cancelled', 7, null, '2026-12-01'), line('planned', 3)]);
    expect(months).toEqual([{ month: '2026-12', planned: 10, due: 5, spent: 0 }, { month: '2027-01', planned: 0, due: 0, spent: 8 }]);
  });
});
