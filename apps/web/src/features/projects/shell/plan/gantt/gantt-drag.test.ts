import { workCalendar, type PlanRowDto } from '@arweqah-platform/shared';
import { describe, expect, it } from 'vitest';
import { dragBlock, dragDates, linkType, nearerEnd } from './gantt-drag';
import { buildTimeline } from './gantt-scale';

const cal = workCalendar({ workDays: [0, 1, 2, 3, 4], holidays: [] });
const timeline = buildTimeline('2026-12-01', '2026-12-31', 'day');
const bar = { start: '2026-12-08', end: '2026-12-10' };
const row = (extra: Partial<PlanRowDto>) => ({ leaf: true, progress: 0, actualStart: null, actualEnd: null, ...extra }) as PlanRowDto;
const free = { locked: false, auto: false };

describe('gantt drag rules (FR-266)', () => {
  it('says why a bar stays: parent, locked baseline, finished, started, or the start edge in automatic mode', () => {
    expect(dragBlock(row({ leaf: false }), 'move', free)).toBe('PARENT');
    expect(dragBlock(row({}), 'move', { ...free, locked: true })).toBe('PLN-10');
    expect(dragBlock(row({ progress: 100 }), 'right', free)).toBe('DONE');
    expect(dragBlock(row({ progress: 30 }), 'move', free)).toBe('STARTED');
    expect(dragBlock(row({ progress: 30 }), 'right', free)).toBeNull();
    expect(dragBlock(row({}), 'left', { ...free, auto: true })).toBe('AUTO');
    expect(dragBlock(row({}), 'move', { ...free, auto: true })).toBeNull();
  });

  it('moves by working days keeping the length, and a day off is skipped', () => {
    const one = timeline.perDay;
    expect(dragDates('move', bar, 2 * one, { timeline, cal })).toEqual({ start: '2026-12-10', end: '2026-12-14' });
    expect(dragDates('move', bar, 2 * one, { timeline, cal }).start).toBe('2026-12-10');
    expect(dragDates('move', bar, -one, { timeline, cal }).start).toBe('2026-12-07');
  });

  it('the start edge never passes the end and the end edge never passes the start', () => {
    const one = timeline.perDay;
    expect(dragDates('left', bar, 10 * one, { timeline, cal })).toEqual({ start: '2026-12-10', end: '2026-12-10' });
    expect(dragDates('right', bar, -10 * one, { timeline, cal })).toEqual({ start: '2026-12-08', end: '2026-12-08' });
    expect(dragDates('right', bar, one, { timeline, cal }).end).toBe('2026-12-13');
  });

  it('names the link type from the ends: end→start FS, start→start SS, end→end FF, start→end SF', () => {
    expect([linkType('e', 's'), linkType('s', 's'), linkType('e', 'e'), linkType('s', 'e')]).toEqual(['FS', 'SS', 'FF', 'SF']);
    expect(nearerEnd(10, 0, 100)).toBe('s');
    expect(nearerEnd(80, 0, 100)).toBe('e');
  });
});
