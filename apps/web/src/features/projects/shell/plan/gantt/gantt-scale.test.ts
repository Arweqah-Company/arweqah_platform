import { describe, expect, it } from 'vitest';
import { buildTimeline } from './gantt-scale';

describe('gantt timeline (FR-266)', () => {
  it('starts on a Sunday a week before the first date and maps dates to pixels', () => {
    const t = buildTimeline('2026-12-09', '2026-12-31', 'day');
    expect(new Date(`${t.start}T00:00:00Z`).getUTCDay()).toBe(0);
    expect(t.start <= '2026-12-02').toBe(true);
    expect(t.x('2026-12-10') - t.x('2026-12-09')).toBe(28);
    expect(t.width).toBe(t.days * 28);
  });

  it('labels with numbers: months as 2026-12, years and quarters when zoomed out, no month names', () => {
    const week = buildTimeline('2026-11-20', '2027-01-15', 'week');
    expect(week.top.map((x) => x.label)).toEqual(expect.arrayContaining(['2026-11', '2026-12', '2027-01']));
    const quarter = buildTimeline('2026-02-01', '2027-05-01', 'quarter');
    expect(quarter.top.map((x) => x.label)).toEqual(['2026', '2027']);
    expect(quarter.bottom.every((x) => /^Q[1-4]$/.test(x.label))).toBe(true);
    expect(week.top.reduce((a, x) => a + x.width, 0)).toBe(week.width);
  });
});
