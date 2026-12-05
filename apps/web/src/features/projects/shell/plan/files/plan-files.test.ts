import type { PlanRowDto } from '@arweqah-platform/shared';
import { describe, expect, it } from 'vitest';
import { planTemplateCsv, planToCsv, rowsFromCsv } from './plan-csv';
import { buildEditRows } from './plan-import';

type Spec = Pick<PlanRowDto, 'id' | 'level' | 'wbs' | 'name'> & Partial<PlanRowDto>;
const row = ({ id, level, wbs, name, ...extra }: Spec): PlanRowDto => ({ id, parentId: null, level, wbs, num: 0, name, leaf: false, start: null, end: null, days: 0, progress: 0, status: null, milestone: false, assignee: null, dependencies: [], conflict: false, actualStart: null, actualEnd: null, noEarlierThan: null, bindingDate: null, note: '', tone: null, baselineStart: null, baselineEnd: null, deviation: null, ...extra });
const leaf = (spec: Spec) => row({ leaf: true, start: '2026-12-01', end: '2026-12-05', days: 5, ...spec });
const PLAN = [row({ id: 's', level: 0, wbs: '1', name: 'مرحلة' }), leaf({ id: 'a', level: 1, wbs: '1.1', name: 'أ' }), leaf({ id: 'b', level: 1, wbs: '1.2', name: 'ب, مع فاصلة', progress: 40, milestone: true, dependencies: [{ predecessorId: 'a', predecessorNum: 2, predecessorWbs: '1.1', type: 'SS', lag: 2 }] })];
const TEAM = [{ userId: 'u1', nameAr: 'سارة', nameEn: 'Sara' }];

describe('plan files (FR-266)', () => {
  it('exports a CSV with the BOM and reads it back to the same rows, quotes and dependencies included', () => {
    const csv = planToCsv(PLAN, () => '');
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    const { rows, problems } = rowsFromCsv(csv);
    expect(problems).toEqual([]);
    expect(rows.map((r) => [r.level, r.name, r.start, r.progress, r.milestone])).toEqual([[0, 'مرحلة', null, 0, false], [1, 'أ', '2026-12-01', 0, false], [1, 'ب, مع فاصلة', '2026-12-01', 40, true]]);
    expect(rows[2]?.preds).toEqual([{ uid: '1.1', type: 'SS', lag: 2 }]);
  });

  it('skips a row with no name or a bad level and leaves a bad date empty, with the line number', () => {
    const csv = 'WBS,Level,Name,Start,End\n1,0,Stage,,\n1.1,9,Bad level,2026-12-01,2026-12-02\n1.2,1,,2026-12-01,2026-12-02\n1.3,1,Odd date,01/12/2026,2026-12-02\n';
    const { rows, problems } = rowsFromCsv(csv);
    expect(rows.map((r) => r.name)).toEqual(['Stage', 'Odd date']);
    expect(problems).toEqual([{ line: 3, code: 'badLevel' }, { line: 4, code: 'noName' }, { line: 5, code: 'badDate' }]);
    expect(rows[1]?.start).toBeNull();
  });

  it('matches by path: the same path keeps the id (updated), another path or a repeated name is new; unknown people and bad links are reported', () => {
    const csv = 'WBS,Level,Name,Start,End,Assignee,Depends on\n1,0,مرحلة,,,,\n1.1,1,أ,2026-12-10,2026-12-12,Sara,\n1.2,1,جديد,2026-12-13,2026-12-14,Nobody,1.1FS+1\n2,0,أ,,,,\n';
    const parsed = rowsFromCsv(csv);
    const out = buildEditRows(parsed.rows, { existing: PLAN, team: TEAM, fileProblems: parsed.problems });
    expect(out.updated).toBe(2);
    expect(out.added).toBe(2);
    expect(out.rows[1]).toMatchObject({ id: 'a', key: 'a', start: '2026-12-10', assigneeUserId: 'u1' });
    expect(out.rows[3]?.id).toBeNull();
    expect(out.rows[2]?.dependencies).toEqual([{ pred: 'a', type: 'FS', lag: 1 }]);
    expect(out.problems).toEqual([{ line: 4, code: 'unknownPerson' }]);
  });

  it('the downloadable template reads back with no problem and every row becomes new in an empty plan, with its links', () => {
    const parsed = rowsFromCsv(planTemplateCsv());
    expect(parsed.problems).toEqual([]);
    const out = buildEditRows(parsed.rows, { existing: [], team: [], fileProblems: parsed.problems });
    expect(out.problems).toEqual([]);
    expect(out.rows.map((r) => r.level)).toEqual([0, 1, 2, 3, 3, 3]);
    expect(out.added).toBe(6);
    expect(out.rows[4]?.dependencies).toHaveLength(1);
    expect(out.rows[5]?.milestone).toBe(true);
  });
});
