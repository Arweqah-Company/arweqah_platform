import { describe, expect, it } from 'vitest';
import { checkPlan, computeRows, parentIndexes, statusOf, type PlanItemInput, type PlanStoredItem } from '@arweqah-platform/shared';

const input = (level: number, name = 'x', extra: Partial<PlanItemInput> = {}): PlanItemInput => ({ id: null, level, name, start: null, end: null, progress: 0, assigneeUserId: null, milestone: false, ref: null, dependencies: [], actualStart: null, actualEnd: null, noEarlierThan: null, bindingDate: null, note: '', tone: null, ...extra });
const leaf = (level: number, start: string, end: string, extra: Partial<PlanItemInput> = {}) => input(level, 'a', { start, end, ...extra });
const view = (i: number, level: number, extra: Partial<PlanStoredItem> = {}): PlanStoredItem => ({ id: `i${i}`, parentId: null, level, name: `n${i}`, start: null, end: null, progress: 0, assigneeUserId: null, milestone: false, dependencies: [], actualStart: null, actualEnd: null, noEarlierThan: null, bindingDate: null, note: '', tone: null, baselineStart: null, baselineEnd: null, ...extra });

describe('plan tree rules (FR-265)', () => {
  it('accepts a stage → deliverable → general → detailed plan and refuses a first row that is not a stage, a skipped level and a level past the last', () => {
    expect(checkPlan([input(0), input(1), input(2), leaf(3, '2026-12-01', '2026-12-05')], 3)).toBeNull();
    expect(checkPlan([input(1)], 3)).toMatchObject({ code: 'PLAN_FIRST_LEVEL' });
    expect(checkPlan([input(0), input(2)], 3)).toMatchObject({ code: 'PLAN_LEVEL_SKIP', row: 1 });
    expect(checkPlan([input(0), input(1), input(2), leaf(3, '2026-12-01', '2026-12-05')], 2)).toMatchObject({ code: 'PLAN_LEVEL_TOO_DEEP', row: 3 });
  });

  it('needs dates on a leaf (not on a parent) and refuses an end before the start', () => {
    expect(checkPlan([input(0), input(1)], 3)).toMatchObject({ code: 'PLAN_DATES_REQUIRED', row: 1 });
    expect(checkPlan([input(0), leaf(1, '2026-12-05', '2026-12-01')], 3)).toMatchObject({ code: 'PLAN_DATES_ORDER' });
    expect(checkPlan([input(0), leaf(1, '2026-12-01', '2026-12-05')], 3)).toBeNull();
  });

  it('finds the parent of each row', () => {
    expect(parentIndexes([{ level: 0 }, { level: 1 }, { level: 2 }, { level: 2 }, { level: 1 }, { level: 0 }])).toEqual([null, 0, 1, 1, 0, null]);
  });

  it('numbers the rows, takes a parent\'s dates from its leaves and weights its progress by their days', () => {
    const rows = computeRows([view(0, 0), view(1, 1, { start: '2026-12-01', end: '2026-12-02', progress: 100 }), view(2, 1, { start: '2026-12-03', end: '2026-12-08', progress: 0 }), view(3, 0), view(4, 1, { start: '2027-01-01', end: '2027-01-01' })], '2026-12-04', new Map());
    expect(rows.map((r) => r.wbs)).toEqual(['1', '1.1', '1.2', '2', '2.1']);
    expect(rows[0]).toMatchObject({ leaf: false, start: '2026-12-01', end: '2026-12-08', days: 8 });
    expect(rows[0]?.progress).toBeCloseTo(25);
    expect(rows[1]?.status).toBe('done');
    expect(rows[2]?.status).toBe('in_progress');
    expect(rows[4]?.status).toBe('not_started');
  });

  it('computes the status: done, late (end passed, not done), in progress, not started', () => {
    expect(statusOf({ progress: 100, start: '2026-01-01', end: '2026-01-02' }, '2026-12-01')).toBe('done');
    expect(statusOf({ progress: 10, start: '2026-01-01', end: '2026-01-02' }, '2026-12-01')).toBe('late');
    expect(statusOf({ progress: 10, start: '2026-12-02', end: '2026-12-09' }, '2026-12-01')).toBe('in_progress');
    expect(statusOf({ progress: 0, start: '2026-12-02', end: '2026-12-09' }, '2026-12-01')).toBe('not_started');
  });
});
