import { workCalendar, type PlanRowDto } from '@arweqah-platform/shared';
import { describe, expect, it } from 'vitest';
import { filterRows, hiddenByCollapse, planPace, planStats } from './plan-view';

const row = (id: string, level: number, extra: Partial<PlanRowDto> = {}): PlanRowDto => ({ id, parentId: null, level, wbs: id, num: 0, name: `n-${id}`, leaf: false, start: null, end: null, days: 0, progress: 0, status: null, milestone: false, assignee: null, dependencies: [], conflict: false, actualStart: null, actualEnd: null, noEarlierThan: null, bindingDate: null, note: '', tone: null, baselineStart: null, baselineEnd: null, deviation: null, ...extra });
const leaf = (id: string, level: number, extra: Partial<PlanRowDto>) => row(id, level, { leaf: true, days: 5, status: 'in_progress', ...extra });

const ROWS = [row('1', 0), row('1.1', 1), leaf('1.1.1', 2, { start: '2026-12-01', end: '2026-12-05', status: 'late', assignee: { userId: 'me', nameAr: 'أنا', nameEn: 'Me' } }), leaf('1.1.2', 2, { start: '2026-12-08', end: '2026-12-12', milestone: true }), row('2', 0), leaf('2.1', 1, { start: '2026-12-20', end: '2026-12-31', progress: 100, status: 'done' })];

describe('plan view helpers (FR-266)', () => {
  it('hides what is under a collapsed row, at any depth', () => {
    expect([...hiddenByCollapse(ROWS, new Set(['1']))].sort()).toEqual(['1.1', '1.1.1', '1.1.2']);
    expect([...hiddenByCollapse(ROWS, new Set(['1.1']))].sort()).toEqual(['1.1.1', '1.1.2']);
    expect(hiddenByCollapse(ROWS, new Set()).size).toBe(0);
  });

  it('the tabs: deliverables (stages and deliverables), late, with the owner party (milestones) and mine, always keeping the parents', () => {
    const ids = (view: Parameters<typeof filterRows>[1]['view']) => filterRows(ROWS, { view, term: '', me: 'me', today: '2026-12-10' }).map((r) => r.id);
    expect(ids('deliverables')).toEqual(['1', '1.1', '2', '2.1']);
    expect(ids('late')).toEqual(['1', '1.1', '1.1.1']);
    expect(ids('owner')).toEqual(['1', '1.1', '1.1.2']);
    expect(ids('mine')).toEqual(['1', '1.1', '1.1.1']);
    expect(ids('all')).toHaveLength(6);
  });

  it('the search matches a name or an exact WBS number and keeps the parents of the matches', () => {
    const ids = (term: string) => filterRows(ROWS, { view: 'all', term, me: 'me', today: '2026-12-10' }).map((r) => r.id);
    expect(ids('N-2.1')).toEqual(['2', '2.1']);
    expect(ids('1.1.2')).toEqual(['1', '1.1', '1.1.2']);
    expect(ids('لا يوجد')).toEqual([]);
  });

  it('the figures: weighted progress, counts, the nearest milestone to come, and the plan end against the project end', () => {
    const stats = planStats(ROWS, '2026-12-25', '2026-12-10');
    expect(stats).toMatchObject({ activities: 3, done: 1, late: 1, nextMilestone: { name: 'n-1.1.2', end: '2026-12-12' }, planEnd: '2026-12-31', overrun: 6 });
    expect(stats.progress).toBeCloseTo(33.33, 1);
    expect(planStats([], null, '2026-12-10')).toMatchObject({ progress: 0, activities: 0, nextMilestone: null, overrun: null });
  });
});

describe('the pace of the plan against today (FR-266)', () => {
  const cal = workCalendar({ workDays: [0, 1, 2, 3, 4], holidays: [] });
  it('is on track, at risk or off track by the gap between planned and real progress', () => {
    const rows = [leaf('a', 0, { start: '2026-12-06', end: '2026-12-10', progress: 0 })];
    expect(planPace(rows, '2026-12-05', cal)).toMatchObject({ planned: 0, health: 'on_track' });
    expect(planPace(rows, '2026-12-08', cal)).toMatchObject({ planned: 60, health: 'off_track' });
    expect(planPace([{ ...(rows[0] as PlanRowDto), progress: 50 }], '2026-12-08', cal)).toMatchObject({ progress: 50, health: 'on_track' });
    expect(planPace([{ ...(rows[0] as PlanRowDto), progress: 40 }], '2026-12-08', cal).health).toBe('at_risk');
  });
});
