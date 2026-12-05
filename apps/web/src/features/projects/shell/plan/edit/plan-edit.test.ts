import { describe, expect, it } from 'vitest';
import { bulkChange, moveSubtree, shiftDates, duplicate, indentRow, insertChild, insertSibling, isError, moveRow, outdentRow, removeRows, subtreeEnd, swapRows, toEditRows, toInputs, type EditResult, type EditRow } from './plan-edit';

const NAMES = ['مرحلة جديدة', 'مخرج جديد', 'نشاط عام جديد', 'نشاط جديد'];
const make = (levels: number[]): EditRow[] => toEditRows(levels.map((level, i) => ({ id: null, level, name: `r${i}`, start: '2026-12-01', end: '2026-12-05', progress: 0, assigneeUserId: null, milestone: false, ref: null, dependencies: [], actualStart: null, actualEnd: null, noEarlierThan: null, bindingDate: null, note: '', tone: null })));
const levels = (r: EditResult) => (isError(r) ? r.error : r.rows.map((x) => `${x.level}${x.name}`).join(' '));

describe('plan edit operations (FR-266)', () => {
  const rows = make([0, 1, 2, 2, 1, 0, 1]);

  it('finds the end of a subtree', () => {
    expect([subtreeEnd(rows, 0), subtreeEnd(rows, 1), subtreeEnd(rows, 2), subtreeEnd(rows, 5)]).toEqual([5, 4, 3, 7]);
  });

  it('inserts a sibling below (after the subtree) or above, with the default name and dates', () => {
    const below = insertSibling(rows, 1, { position: 'below', today: '2026-12-10', names: NAMES });
    expect(levels(below)).toBe('0r0 1r1 2r2 2r3 1مخرج جديد 1r4 0r5 1r6');
    if (!isError(below)) expect(below.rows[4]).toMatchObject({ start: '2026-12-10', end: '2026-12-14', id: null });
    expect(levels(insertSibling(rows, 5, { position: 'above', today: '2026-12-10', names: NAMES }))).toBe('0r0 1r1 2r2 2r3 1r4 0مرحلة جديدة 0r5 1r6');
  });

  it('inserts a child at the end of what is under the row, and refuses past the last level', () => {
    expect(levels(insertChild(rows, 1, { lastLevel: 3, today: '2026-12-10', names: NAMES }))).toBe('0r0 1r1 2r2 2r3 2نشاط عام جديد 1r4 0r5 1r6');
    expect(levels(insertChild(rows, 2, { lastLevel: 2, today: '2026-12-10', names: NAMES }))).toBe('tooDeep');
  });

  it('duplicates a row with its subtree as new rows', () => {
    const copy = duplicate(rows, 1);
    expect(levels(copy)).toBe('0r0 1r1 2r2 2r3 1r1 2r2 2r3 1r4 0r5 1r6');
    if (!isError(copy)) expect(copy.rows.slice(4, 7).every((r) => r.id === null && !rows.some((o) => o.key === r.key))).toBe(true);
  });

  it('removes rows with what is under them', () => {
    expect(removeRows(rows, [1]).map((r) => r.name)).toEqual(['r0', 'r4', 'r5', 'r6']);
    expect(removeRows(rows, [2, 5]).map((r) => r.name)).toEqual(['r0', 'r1', 'r3', 'r4']);
  });

  it('moves a row among its siblings with its subtree, and refuses at the ends', () => {
    expect(levels(moveRow(rows, 4, -1))).toBe('0r0 1r4 1r1 2r2 2r3 0r5 1r6');
    expect(levels(moveRow(rows, 1, 1))).toBe('0r0 1r4 1r1 2r2 2r3 0r5 1r6');
    expect(levels(moveRow(rows, 1, -1))).toBe('firstInLevel');
    expect(levels(moveRow(rows, 4, 1))).toBe('lastInLevel');
  });

  it('swaps two rows of the same level, and says why it cannot', () => {
    expect(levels(swapRows(rows, [0, 5]))).toBe('0r5 1r6 0r0 1r1 2r2 2r3 1r4');
    expect(levels(swapRows(rows, [0]))).toBe('selectTwo');
    expect(levels(swapRows(rows, [1, 2]))).toBe('sameLevel');
    expect(levels(swapRows(rows, [2, 3]))).toBe('0r0 1r1 2r3 2r2 1r4 0r5 1r6');
  });

  it('indents under the row above (with its subtree) and outdents, refusing a stage, a missing parent and a level past the last', () => {
    expect(levels(indentRow(rows, 3, 3))).toBe('0r0 1r1 2r2 3r3 1r4 0r5 1r6');
    expect(levels(indentRow(rows, 4, 3))).toBe('0r0 1r1 2r2 2r3 2r4 0r5 1r6');
    expect(levels(indentRow(rows, 0, 3))).toBe('noParent');
    expect(levels(indentRow(rows, 3, 2))).toBe('tooDeep');
    expect(levels(indentRow(rows, 1, 3))).toBe('noParent');
    expect(levels(outdentRow(rows, 1))).toBe('0r0 0r1 1r2 1r3 1r4 0r5 1r6');
    expect(levels(outdentRow(rows, 0))).toBe('stageIndent');
  });

  it('turns rows back into what a save sends, without keys', () => {
    expect(Object.keys(toInputs(rows)[0] as object).sort()).toEqual(['actualEnd', 'actualStart', 'assigneeUserId', 'bindingDate', 'dependencies', 'end', 'id', 'level', 'milestone', 'name', 'noEarlierThan', 'note', 'progress', 'ref', 'start', 'tone']);
  });

  it('sends the key as ref and drops a dependency whose predecessor was deleted', () => {
    const base = make([0, 1, 1]);
    const linked = base.map((r, i) => (i === 2 ? { ...r, dependencies: [{ pred: (base[1] as EditRow).key, type: 'FS' as const, lag: 0 }, { pred: 'gone', type: 'SS' as const, lag: 1 }] } : r));
    const out = toInputs(linked);
    expect(out[2]?.ref).toBe((linked[2] as EditRow).key);
    expect(out[2]?.dependencies).toEqual([{ pred: (base[1] as EditRow).key, type: 'FS', lag: 0 }]);
  });

  it('changes only the selected rows that have nothing under them, and counts them', () => {
    const keys = new Set(rows.map((r) => r.key));
    const done = bulkChange(rows, keys, () => ({ progress: 50 }));
    expect(done.count).toBe(4);
    expect(done.rows.filter((r) => r.progress === 50).map((r) => r.name)).toEqual(['r2', 'r3', 'r4', 'r6']);
    expect(bulkChange(rows, new Set([rows[0]!.key]), () => ({ progress: 50 })).count).toBe(0);
  });

  it('shifts the dates of the selected rows by days, forward or back', () => {
    const keys = new Set([rows[2]!.key]);
    expect(shiftDates(rows, keys, 3).rows[2]).toMatchObject({ start: '2026-12-04', end: '2026-12-08' });
    expect(shiftDates(rows, keys, -1).rows[2]).toMatchObject({ start: '2026-11-30', end: '2026-12-04' });
  });

  it('moves a subtree by drag and drop, and refuses a drop inside itself or one that breaks the levels', () => {
    expect(levels(moveSubtree(rows, 5, 1))).toBe('0r0 0r5 1r6 1r1 2r2 2r3 1r4');
    expect(levels(moveSubtree(rows, 4, 0))).toBe('cannotMoveHere');
    expect(levels(moveSubtree(rows, 1, 3))).toBe('cannotMoveHere');
    expect(levels(moveSubtree(rows, 4, 7))).toBe('0r0 1r1 2r2 2r3 0r5 1r6 1r4');
    expect(levels(moveSubtree(rows, 2, 0))).toBe('cannotMoveHere');
    expect(levels(moveSubtree(rows, 1, 5))).toBe('0r0 1r4 1r1 2r2 2r3 0r5 1r6');
  });
});
