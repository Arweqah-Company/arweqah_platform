import { workCalendar } from '@arweqah-platform/shared';
import { describe, expect, it } from 'vitest';
import { toEditRows } from './plan-edit';
import { addLinkRows } from './plan-schedule-ops';

const ctx = { today: '2026-12-01', cal: workCalendar({ workDays: [0, 1, 2, 3, 4], holidays: [] }) };
const item = (level: number, name: string, start: string | null = null, end: string | null = null) => ({ id: null, level, name, start, end, progress: 0, assigneeUserId: null, milestone: false, ref: null, dependencies: [], actualStart: null, actualEnd: null, noEarlierThan: null, bindingDate: null, note: '', tone: null });
const rows = toEditRows([item(0, 'م'), item(1, 'أ', '2026-12-01', '2026-12-03'), item(1, 'ب', '2026-12-06', '2026-12-08'), item(1, 'ج', '2026-12-09', '2026-12-10')]);
const [stage, a, b, c] = rows.map((r) => r.key) as [string, string, string, string];

describe('links drawn on the chart (FR-266)', () => {
  it('puts the link on the later activity, and a second one between the same two takes the new type', () => {
    const first = addLinkRows(rows, { from: a, to: b, type: 'FS' }, ctx);
    expect('rows' in first && first.rows[2]?.dependencies).toEqual([{ pred: a, type: 'FS', lag: 0 }]);
    const again = addLinkRows('rows' in first ? first.rows : rows, { from: a, to: b, type: 'SS' }, ctx);
    expect('rows' in again && again.rows[2]?.dependencies).toEqual([{ pred: a, type: 'SS', lag: 0 }]);
  });

  it('refuses itself, a parent at either end and a circle', () => {
    expect(addLinkRows(rows, { from: a, to: a, type: 'FS' }, ctx)).toEqual({ error: 'self' });
    expect(addLinkRows(rows, { from: stage, to: a, type: 'FS' }, ctx)).toEqual({ error: 'notLeaf' });
    expect(addLinkRows(rows, { from: a, to: stage, type: 'FS' }, ctx)).toEqual({ error: 'notLeaf' });
    const chain = addLinkRows(rows, { from: a, to: b, type: 'FS' }, ctx);
    const next = 'rows' in chain ? addLinkRows(chain.rows, { from: b, to: c, type: 'FS' }, ctx) : chain;
    expect(addLinkRows('rows' in next ? next.rows : rows, { from: c, to: a, type: 'FS' }, ctx)).toEqual({ error: 'cycle' });
  });
});
