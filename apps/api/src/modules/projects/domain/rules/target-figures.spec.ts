import { describe, expect, it } from 'vitest';
import { achievedOf, isOverdue, latestMeasurement, percentOf, statusAfterQuantity } from './target-figures';
import type { TargetMeasurementView, TargetWorkView } from '../types/project-target.types';

const work = (over: Partial<TargetWorkView>): TargetWorkView => ({ id: 'w', targetId: 't', name: 'عمل', kind: '', ownerUserId: null, dueOn: null, status: 'in_progress', contribution: 'direct', planned: 10, achieved: 0, notes: '', ...over });
const reading = (measuredOn: string, value: number, id = measuredOn): TargetMeasurementView => ({ id, targetId: 't', measuredOn, value, note: '', recordedBy: null });

describe('target figures (FR-274)', () => {
  it('sums the achieved quantity of the direct works only', () => {
    expect(achievedOf('works', [work({ achieved: 3 }), work({ achieved: 4 }), work({ contribution: 'indirect', achieved: 9 })], [])).toBe(7);
  });

  it('takes the latest measurement by date for a manual target, 0 with none, and the last entered on a tie', () => {
    expect(achievedOf('manual', [], [])).toBe(0);
    expect(achievedOf('manual', [], [reading('2026-11-25', 81), reading('2026-11-24', 76)])).toBe(81);
    expect(latestMeasurement([reading('2026-11-25', 1, 'a'), reading('2026-11-25', 2, 'b')])?.id).toBe('b');
  });

  it('rounds the percent and holds it between 0 and 100', () => {
    expect(percentOf(5, 12)).toBe(42);
    expect(percentOf(30, 12)).toBe(100);
    expect(percentOf(-3, 12)).toBe(0);
    expect(percentOf(3, 0)).toBe(0);
  });

  it('starts a work that gets a quantity, and only then', () => {
    expect(statusAfterQuantity('not_started', 1)).toBe('in_progress');
    expect(statusAfterQuantity('not_started', 0)).toBe('not_started');
    expect(statusAfterQuantity('stalled', 4)).toBe('stalled');
  });

  it('marks a work overdue past its due date unless it is done', () => {
    expect(isOverdue('2026-12-01', 'in_progress', '2026-12-02')).toBe(true);
    expect(isOverdue('2026-12-01', 'done', '2026-12-02')).toBe(false);
    expect(isOverdue(null, 'in_progress', '2026-12-02')).toBe(false);
    expect(isOverdue('2026-12-02', 'in_progress', '2026-12-02')).toBe(false);
  });
});
