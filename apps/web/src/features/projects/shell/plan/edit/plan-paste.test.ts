import { workCalendar } from '@arweqah-platform/shared';
import { describe, expect, it } from 'vitest';
import { calcRows } from './plan-schedule-ops';
import { copyRange, fillDown, parseTsv, pasteGrid, writeRange } from './plan-paste';
import type { EditRow } from './plan-edit';

const base = { id: null, progress: 0, assigneeUserId: null, milestone: false, ref: null, dependencies: [], actualStart: null, actualEnd: null, noEarlierThan: null, bindingDate: null, note: '', tone: null };
const rows: EditRow[] = [
  { ...base, key: 'a', level: 0, name: 'S', start: null, end: null },
  { ...base, key: 'b', level: 1, name: 'x', start: '2026-12-06', end: '2026-12-10' },
  { ...base, key: 'c', level: 1, name: 'y', start: '2026-12-13', end: '2026-12-17' },
];
const env = { ctx: { today: '2026-12-01', cal: workCalendar({ workDays: [0, 1, 2, 3, 4], holidays: [] }) }, dateMode: 'manual' as const, team: [{ userId: 'u1', names: ['Sara', 'سارة'] }] };

describe('plan paste (FR-266)', () => {
  it('reads Excel text with quotes, tabs and line breaks', () => {
    expect(parseTsv('a\tb\n"c\td"\t"e""f"\n')).toEqual([['a', 'b'], ['c\td', 'e"f']]);
  });
  it('fills cells from the cell it was made in, to the right and downward', () => {
    const r = pasteGrid(rows, { row: 1, column: 'name' }, [['n1', 'سارة'], ['n2', 'Sara']], env);
    expect(r.done).toBe(4);
    expect(r.rows.slice(1).map((x) => [x.name, x.assigneeUserId])).toEqual([['n1', 'u1'], ['n2', 'u1']]);
  });
  it('refuses a cell on its own and keeps the rest', () => {
    const r = pasteGrid(rows, { row: 0, column: 'start' }, [['2026-12-08'], ['2026-12-11'], ['no']], env);
    expect(r.refused.map((x) => x.code)).toEqual(['leafOnly', 'notWorkday', 'badDate']);
    expect(r.rows[1]?.start).toBe('2026-12-06');
    expect(r.done).toBe(0);
  });
  it('sets a duration and refuses what falls past the table', () => {
    const r = pasteGrid(rows, { row: 2, column: 'days' }, [['3'], ['9']], env);
    expect(r.rows[2]?.end).toBe('2026-12-15');
    expect(r.refused[0]?.code).toBe('outside');
  });
  it('copies a block as tab-separated text with the shown dates, days and person', () => {
    const calc = calcRows(rows, env.ctx);
    const text = copyRange(rows, calc, { r0: 1, r1: 2, c0: 0, c1: 4 }, () => '');
    expect(text).toBe('x\t\t2026-12-06\t2026-12-10\t5\ny\t\t2026-12-13\t2026-12-17\t5');
  });
  it('one pasted value fills the whole block, and an empty text clears it', () => {
    const filled = writeRange(rows, { r0: 1, r1: 2, c0: 0, c1: 0 }, [['same']], env);
    expect(filled.rows.slice(1).map((r) => r.name)).toEqual(['same', 'same']);
    const cleared = writeRange(rows, { r0: 1, r1: 2, c0: 11, c1: 11 }, [['']], env);
    expect(cleared.done).toBe(2);
  });
  it('fills down the first row of the block into the rows below', () => {
    const r = fillDown(rows, { r0: 1, r1: 2, c0: 2, c1: 3 }, { calc: calcRows(rows, env.ctx), person: () => '', env });
    expect(r.rows.slice(1).map((x) => [x.start, x.end])).toEqual([['2026-12-06', '2026-12-10'], ['2026-12-06', '2026-12-10']]);
  });
});
