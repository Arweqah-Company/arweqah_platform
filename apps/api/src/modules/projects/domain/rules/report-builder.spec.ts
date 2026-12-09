import { describe, expect, it } from 'vitest';
import { reportDefinitionSchema, type ReportDefinition } from '@arweqah-platform/shared';
import { definitionProblem, runDefinition, type ReportRow } from './report-builder';

const def = (over: Partial<ReportDefinition> & Pick<ReportDefinition, 'source' | 'columns'>): ReportDefinition => reportDefinitionSchema.parse(over);

const costs: ReportRow[] = [
  { code: '1.1', deliverable: 'A', item: 'Travel', planned: 100, spent: 40, remaining: 60, beneficiary: 'x' },
  { code: '1.2', deliverable: 'A', item: 'Hotel', planned: 300, spent: 100, remaining: 200, beneficiary: null },
  { code: '2.1', deliverable: 'B', item: 'Travel', planned: 50, spent: null, remaining: 50, beneficiary: 'y' },
];

describe('FR-278: custom report definition', () => {
  it('accepts a definition whose columns, filters, grouping and sort belong to the source', () => {
    expect(definitionProblem(def({ source: 'costs', columns: ['code', 'planned'], filters: [{ field: 'planned', op: 'gte', value: 100 }], sort: { field: 'planned', dir: 'desc' } }))).toBeNull();
  });

  it('rejects an unknown column, a repeated column and an unknown filter field', () => {
    expect(definitionProblem(def({ source: 'costs', columns: ['nope'] }))).toMatch(/Unknown column/);
    expect(definitionProblem(def({ source: 'costs', columns: ['code', 'code'] }))).toMatch(/twice/);
    expect(definitionProblem(def({ source: 'costs', columns: ['code'], filters: [{ field: 'zzz', op: 'eq', value: 'a' }] }))).toMatch(/Unknown field/);
  });

  it('rejects an operation that does not suit the field and a value of the wrong kind', () => {
    expect(definitionProblem(def({ source: 'costs', columns: ['code'], filters: [{ field: 'planned', op: 'contains', value: 'a' }] }))).toMatch(/does not apply/);
    expect(definitionProblem(def({ source: 'costs', columns: ['code'], filters: [{ field: 'planned', op: 'gte', value: 'abc' }] }))).toMatch(/needs a number/);
    expect(definitionProblem(def({ source: 'costs', columns: ['code'], filters: [{ field: 'expectedOn', op: 'gte', value: 'soon' }] }))).toMatch(/needs a date/);
    expect(definitionProblem(def({ source: 'risks', columns: ['title'], filters: [{ field: 'grade', op: 'in', value: ['extreme'] }] }))).toMatch(/list/);
    expect(definitionProblem(def({ source: 'risks', columns: ['title'], filters: [{ field: 'shared', op: 'eq', value: 'maybe' }] }))).toMatch(/yes or no/);
  });

  it('rejects grouping by a field that cannot group and sorting by a column the report does not show', () => {
    expect(definitionProblem(def({ source: 'costs', columns: ['code'], groupBy: 'planned' }))).toMatch(/cannot group/);
    expect(definitionProblem(def({ source: 'costs', columns: ['code'], sort: { field: 'planned', dir: 'asc' } }))).toMatch(/Sort by a column/);
  });
});

describe('FR-278: custom report engine', () => {
  it('keeps the chosen columns in order, filters with «and», and totals the amounts', () => {
    const out = runDefinition(costs, def({ source: 'costs', columns: ['item', 'planned', 'spent'], filters: [{ field: 'item', op: 'eq', value: 'travel' }] }));
    expect(out.columns).toEqual(['item', 'planned', 'spent']);
    expect(out.rows).toEqual([{ item: 'Travel', planned: 100, spent: 40 }, { item: 'Travel', planned: 50, spent: null }]);
    expect(out.totals).toEqual({ item: null, planned: 150, spent: 40 });
    expect(out.matched).toBe(2);
  });

  it('sorts with the empty values last, either way', () => {
    const asc = runDefinition(costs, def({ source: 'costs', columns: ['code', 'spent'], sort: { field: 'spent', dir: 'asc' } }));
    expect(asc.rows.map((r) => r.code)).toEqual(['1.1', '1.2', '2.1']);
    const desc = runDefinition(costs, def({ source: 'costs', columns: ['code', 'spent'], sort: { field: 'spent', dir: 'desc' } }));
    expect(desc.rows.map((r) => r.code)).toEqual(['1.2', '1.1', '2.1']);
  });

  it('supports empty, not empty and «not equal» (which keeps an empty cell)', () => {
    const base = { source: 'costs' as const, columns: ['code'] };
    expect(runDefinition(costs, def({ ...base, filters: [{ field: 'beneficiary', op: 'empty', value: null }] })).rows).toEqual([{ code: '1.2' }]);
    expect(runDefinition(costs, def({ ...base, filters: [{ field: 'beneficiary', op: 'notEmpty', value: null }] })).rows).toHaveLength(2);
    expect(runDefinition(costs, def({ ...base, filters: [{ field: 'beneficiary', op: 'neq', value: 'x' }] })).rows.map((r) => r.code)).toEqual(['1.2', '2.1']);
  });

  it('groups: a row per value with the count and the sums, and a totals row', () => {
    const out = runDefinition(costs, def({ source: 'costs', columns: ['deliverable', 'planned', 'spent', 'code'], groupBy: 'deliverable', sort: { field: 'planned', dir: 'desc' } }));
    expect(out.columns).toEqual(['deliverable', '_count', 'planned', 'spent']);
    expect(out.rows).toEqual([{ deliverable: 'A', _count: 2, planned: 400, spent: 140 }, { deliverable: 'B', _count: 1, planned: 50, spent: null }]);
    expect(out.totals).toEqual({ deliverable: null, _count: 3, planned: 450, spent: 140 });
  });

  it('averages a percent per group', () => {
    const plan: ReportRow[] = [{ status: 'done', progress: 100 }, { status: 'late', progress: 20 }, { status: 'late', progress: 41 }];
    const out = runDefinition(plan, def({ source: 'plan', columns: ['status', 'progress'], groupBy: 'status' }));
    expect(out.rows).toEqual([{ status: 'done', _count: 1, progress: 100 }, { status: 'late', _count: 2, progress: 31 }]);
  });

  it('filters dates, choices and flags', () => {
    const risks: ReportRow[] = [{ title: 'a', grade: 'high', recordedOn: '2026-12-01', shared: 'yes' }, { title: 'b', grade: 'low', recordedOn: '2026-11-01', shared: 'no' }];
    const run = (filters: ReportDefinition['filters']) => runDefinition(risks, def({ source: 'risks', columns: ['title'], filters })).rows.map((r) => r.title);
    expect(run([{ field: 'recordedOn', op: 'gte', value: '2026-12-01' }])).toEqual(['a']);
    expect(run([{ field: 'grade', op: 'in', value: ['low', 'medium'] }])).toEqual(['b']);
    expect(run([{ field: 'shared', op: 'eq', value: 'yes' }])).toEqual(['a']);
  });

  it('cuts at the most rows and says so', () => {
    const many: ReportRow[] = Array.from({ length: 5001 }, (_, i) => ({ code: String(i) }));
    const out = runDefinition(many, def({ source: 'costs', columns: ['code'] }));
    expect(out.rows).toHaveLength(5000);
    expect(out.truncated).toBe(true);
    expect(out.matched).toBe(5001);
  });
});
