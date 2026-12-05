import { describe, expect, it } from 'vitest';
import { autoDates, checkPlan, conflictsOf, floatsOf, dependencyProblem, distributeDays, fitDurations, formatLink, parseLinks, scheduleByDependencies, type DepNode, type PlanItemInput } from '@arweqah-platform/shared';

const node = (id: string, start: string, end: string, links: DepNode['links'] = []): DepNode => ({ id, leaf: true, start, end, links });
const parent = (id: string, start: string, end: string): DepNode => ({ id, leaf: false, start, end, links: [] });

describe('plan dependencies (FR-266)', () => {
  it('finds a conflict for each of the four types and none when the dates respect the link', () => {
    const a = node('a', '2026-12-01', '2026-12-05');
    expect(conflictsOf([a, node('b', '2026-12-05', '2026-12-08', [{ pred: 'a', type: 'FS', lag: 0 }])])).toEqual(new Set(['b']));
    expect(conflictsOf([a, node('b', '2026-12-06', '2026-12-08', [{ pred: 'a', type: 'FS', lag: 0 }])]).size).toBe(0);
    expect(conflictsOf([a, node('b', '2026-11-30', '2026-12-08', [{ pred: 'a', type: 'SS', lag: 0 }])])).toEqual(new Set(['b']));
    expect(conflictsOf([a, node('b', '2026-12-02', '2026-12-04', [{ pred: 'a', type: 'FF', lag: 0 }])])).toEqual(new Set(['b']));
    expect(conflictsOf([a, node('b', '2026-11-20', '2026-11-30', [{ pred: 'a', type: 'SF', lag: 0 }])])).toEqual(new Set(['b']));
    expect(conflictsOf([a, node('b', '2026-12-07', '2026-12-08', [{ pred: 'a', type: 'FS', lag: 1 }])]).size).toBe(0);
    expect(conflictsOf([a, node('b', '2026-12-06', '2026-12-08', [{ pred: 'a', type: 'FS', lag: 1 }])])).toEqual(new Set(['b']));
  });

  it('refuses a link to itself, a repeated link, an unknown or parent predecessor and a circle', () => {
    const a = node('a', '2026-12-01', '2026-12-02');
    expect(dependencyProblem([node('a', '2026-12-01', '2026-12-02', [{ pred: 'a', type: 'FS', lag: 0 }])])?.code).toBe('PLAN_DEP_SELF');
    const link = { pred: 'a', type: 'FS' as const, lag: 0 };
    expect(dependencyProblem([a, node('b', '2026-12-03', '2026-12-04', [link, link])])?.code).toBe('PLAN_DEP_DUPLICATE');
    expect(dependencyProblem([node('b', '2026-12-03', '2026-12-04', [link])])?.code).toBe('PLAN_DEP_UNKNOWN');
    expect(dependencyProblem([parent('a', '2026-12-01', '2026-12-02'), node('b', '2026-12-03', '2026-12-04', [link])])?.code).toBe('PLAN_DEP_NOT_LEAF');
    expect(dependencyProblem([node('a', '2026-12-01', '2026-12-02', [{ pred: 'b', type: 'FS', lag: 0 }]), node('b', '2026-12-03', '2026-12-04', [link])])?.code).toBe('PLAN_DEP_CYCLE');
    expect(dependencyProblem([a, node('b', '2026-12-03', '2026-12-04', [link])])).toBeNull();
  });

  it('checkPlan applies the dependency rules to rows given by id or by ref', () => {
    const row = (level: number, extra: Partial<PlanItemInput> = {}): PlanItemInput => ({ id: null, level, name: 'x', start: '2026-12-01', end: '2026-12-03', progress: 0, assigneeUserId: null, milestone: false, ref: null, dependencies: [], actualStart: null, actualEnd: null, noEarlierThan: null, bindingDate: null, ...extra });
    const items = [row(0), row(1, { ref: 'p' }), row(1, { ref: 'q', dependencies: [{ pred: 'p', type: 'FS', lag: 0 }] })];
    expect(checkPlan(items, 3)).toBeNull();
    expect(checkPlan([row(0), row(1, { ref: 'p', dependencies: [{ pred: 'q', type: 'FS', lag: 0 }] }), row(1, { ref: 'q', dependencies: [{ pred: 'p', type: 'FS', lag: 0 }] })], 3)).toMatchObject({ code: 'PLAN_DEP_CYCLE' });
  });

  it('schedules by dependencies: moves only what breaks a link, later, with the same length; stops on a circle; says when nothing needs it', () => {
    const a = node('a', '2026-12-01', '2026-12-05');
    const b = node('b', '2026-12-03', '2026-12-06', [{ pred: 'a', type: 'FS', lag: 2 }]);
    const done = scheduleByDependencies([a, b]);
    expect(done.status).toBe('changed');
    expect(done.dates.get('b')).toEqual({ start: '2026-12-08', end: '2026-12-11' });
    expect(scheduleByDependencies([a, node('b', '2026-12-10', '2026-12-12', [{ pred: 'a', type: 'FS', lag: 0 }])]).status).toBe('unchanged');
    expect(scheduleByDependencies([a, node('c', '2026-12-10', '2026-12-12')]).status).toBe('none');
    expect(scheduleByDependencies([node('a', '2026-12-01', '2026-12-02', [{ pred: 'b', type: 'FS', lag: 0 }]), node('b', '2026-12-01', '2026-12-02', [{ pred: 'a', type: 'FS', lag: 0 }])]).status).toBe('cycle');
  });

  it('writes and reads «3FS+2»', () => {
    expect(formatLink('3', 'FS', 2)).toBe('3FS+2');
    expect(formatLink('1.2', 'SS', -1)).toBe('1.2SS-1');
    expect(formatLink('4', 'FS', 0)).toBe('4FS');
    const ids = new Map([['3', 'x'], ['1.2', 'y']]);
    expect(parseLinks('3FS+2, 1.2ss-1', ids)).toEqual({ links: [{ pred: 'x', type: 'FS', lag: 2 }, { pred: 'y', type: 'SS', lag: -1 }] });
    expect(parseLinks('3', ids)).toEqual({ links: [{ pred: 'x', type: 'FS', lag: 0 }] });
    expect(parseLinks('9FS', ids)).toEqual({ bad: '9FS' });
    expect(parseLinks('abc', ids)).toEqual({ bad: 'abc' });
  });

  it('calculates dates from the project start, durations and dependencies', () => {
    const items = [
      { id: 's', level: 0, days: 0, leaf: false, parent: null, links: [] },
      { id: 'd1', level: 1, days: 0, leaf: false, parent: 0, links: [] },
      { id: 'a', level: 2, days: 3, leaf: true, parent: 1, links: [] },
      { id: 'b', level: 2, days: 2, leaf: true, parent: 1, links: [] },
      { id: 'd2', level: 1, days: 0, leaf: false, parent: 0, links: [] },
      { id: 'c', level: 2, days: 4, leaf: true, parent: 4, links: [{ pred: 'b', type: 'FS' as const, lag: 0 }] },
    ];
    const dates = autoDates(items, '2026-12-01') as Map<string, { start: string; end: string }>;
    expect(dates.get('a')).toEqual({ start: '2026-12-01', end: '2026-12-03' });
    expect(dates.get('b')).toEqual({ start: '2026-12-04', end: '2026-12-05' });
    expect(dates.get('c')).toEqual({ start: '2026-12-06', end: '2026-12-09' });
    expect(dates.get('s')).toEqual({ start: '2026-12-01', end: '2026-12-09' });
    const circular = items.map((i) => (i.id === 'a' ? { ...i, links: [{ pred: 'c', type: 'FS' as const, lag: 0 }] } : i));
    expect(autoDates(circular, '2026-12-01')).toBeNull();
  });

  it('spreads a duration over activities by proportion (each at least a day) and fits durations to a span', () => {
    expect(distributeDays([2, 2, 4], 16)).toEqual([4, 4, 8]);
    expect(distributeDays([1, 1, 1], 10).reduce((a, b) => a + b, 0)).toBe(10);
    expect(distributeDays([5, 5, 5], 2)).toEqual([1, 1, 1]);
    expect(fitDurations([2, 4], 6, 12)).toEqual([4, 8]);
    expect(fitDurations([1], 10, 2)).toEqual([1]);
  });
});

describe('critical path and float (FR-266)', () => {
  it('gives zero float to the chain that ends the plan and positive float to an activity with room', () => {
    const a = node('a', '2026-12-01', '2026-12-05');
    const b = node('b', '2026-12-06', '2026-12-10', [{ pred: 'a', type: 'FS', lag: 0 }]);
    const c = node('c', '2026-12-01', '2026-12-03');
    const floats = floatsOf([a, b, c]);
    expect(floats.get('a')).toEqual({ float: 0, critical: true });
    expect(floats.get('b')).toEqual({ float: 0, critical: true });
    expect(floats.get('c')).toEqual({ float: 7, critical: false });
    expect(floatsOf([node('x', '2026-12-01', '2026-12-02', [{ pred: 'y', type: 'FS', lag: 0 }]), node('y', '2026-12-01', '2026-12-02', [{ pred: 'x', type: 'FS', lag: 0 }])]).size).toBe(0);
  });
});
