import type { PortalPlanRowDto } from '@arweqah-platform/shared';
import { describe, expect, it } from 'vitest';
import { foldedAtStart, monthsOf, positionOf, rangeOf, summarize, visibleRows } from './plan-view';

const row = (id: string, level: number, over: Partial<PortalPlanRowDto> = {}): PortalPlanRowDto => ({ id, wbs: id, level, name: `بند ${id}`, leaf: false, start: null, end: null, progress: 0, status: null, milestone: false, ...over });
const ROWS = [
  row('1', 1),
  row('1.1', 2),
  row('1.1.1', 3),
  row('1.1.1.1', 4, { leaf: true, start: '2026-12-01', end: '2026-12-10', progress: 100, status: 'done' }),
  row('1.2', 2, { leaf: true, start: '2026-12-11', end: '2026-12-31', progress: 40, status: 'late' }),
  row('2', 1, { leaf: true, start: '2027-01-05', end: '2027-02-20', progress: 0, status: 'not_started' }),
];

describe('The plan view of the owner portal (FR-272 j-9)', () => {
  it('starts open down to level two and folds the deeper headings', () => {
    expect([...foldedAtStart(ROWS)]).toEqual(['1.1.1']);
    expect(visibleRows(ROWS, foldedAtStart(ROWS), { q: '', status: '' }).map((r) => r.id)).toEqual(['1', '1.1', '1.1.1', '1.2', '2']);
  });

  it('folding a heading hides everything under it', () => {
    expect(visibleRows(ROWS, new Set(['1']), { q: '', status: '' }).map((r) => r.id)).toEqual(['1', '2']);
  });

  it('a search or a status filter shows the matches with the rows above them, even when folded', () => {
    expect(visibleRows(ROWS, new Set(['1', '1.1.1']), { q: '1.1.1.1', status: '' }).map((r) => r.id)).toEqual(['1', '1.1', '1.1.1', '1.1.1.1']);
    expect(visibleRows(ROWS, new Set(), { q: '', status: 'late' }).map((r) => r.id)).toEqual(['1', '1.2']);
  });

  it('sums up the leaf rows: average progress, counts, and the next item that ends', () => {
    const s = summarize(ROWS, '2026-12-06');
    expect(s.total).toBe(3);
    expect(s.progress).toBe(47);
    expect(s.counts).toEqual({ not_started: 1, in_progress: 0, done: 1, late: 1 });
    expect(s.next?.id).toBe('1.2');
  });

  it('places dates on the scale and builds the month ruler', () => {
    const range = rangeOf(ROWS)!;
    expect(range).toEqual({ from: '2026-12-01', to: '2027-02-20' });
    expect(positionOf('2026-12-01', range.from, range.to)).toBe(0);
    expect(positionOf('2027-02-20', range.from, range.to)).toBe(100);
    expect(monthsOf(range.from, range.to)).toEqual(['2026-12-01', '2027-01-01', '2027-02-01']);
    expect(rangeOf([row('x', 1)])).toBeNull();
  });
});
