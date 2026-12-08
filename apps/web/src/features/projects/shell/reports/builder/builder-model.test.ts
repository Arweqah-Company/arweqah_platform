import { REPORT_SOURCE_FIELDS, type ReportDefinition } from '@arweqah-platform/shared';
import { describe, expect, it } from 'vitest';
import { emptyDefinition, filterReady, moveColumn, newFilter, sameDefinition, sendable } from './builder-model';

const costs = REPORT_SOURCE_FIELDS.costs;
const field = (id: string) => costs.find((f) => f.id === id)!;

describe('FR-278: report builder model', () => {
  it('starts a report with the first four columns of the source', () => {
    expect(emptyDefinition('costs', costs)).toEqual({ source: 'costs', columns: ['code', 'deliverable', 'item', 'description'], filters: [], groupBy: null, sort: null });
  });

  it('starts a filter with an operation that suits the field', () => {
    expect(newFilter(field('planned'))).toEqual({ field: 'planned', op: 'eq', value: null });
    expect(newFilter(REPORT_SOURCE_FIELDS.risks.find((f) => f.id === 'grade')!)).toEqual({ field: 'grade', op: 'in', value: [] });
    expect(newFilter(REPORT_SOURCE_FIELDS.risks.find((f) => f.id === 'shared')!)).toEqual({ field: 'shared', op: 'eq', value: 'yes' });
  });

  it('keeps back a filter that has no value yet, but not «empty»', () => {
    expect(filterReady({ field: 'planned', op: 'gte', value: null })).toBe(false);
    expect(filterReady({ field: 'item', op: 'contains', value: '' })).toBe(false);
    expect(filterReady({ field: 'grade', op: 'in', value: [] })).toBe(false);
    expect(filterReady({ field: 'planned', op: 'gte', value: 0 })).toBe(true);
    expect(filterReady({ field: 'beneficiary', op: 'empty', value: null })).toBe(true);
  });

  it('sends only ready filters and drops a sort the grouped report no longer has', () => {
    const def: ReportDefinition = { source: 'costs', columns: ['deliverable', 'planned'], filters: [{ field: 'planned', op: 'gte', value: null }], groupBy: 'deliverable', sort: { field: 'code', dir: 'asc' } };
    expect(sendable(def)).toEqual({ ...def, filters: [], sort: null });
  });

  it('moves a column and stops at the ends', () => {
    expect(moveColumn(['a', 'b', 'c'], 'b', -1)).toEqual(['b', 'a', 'c']);
    expect(moveColumn(['a', 'b', 'c'], 'a', -1)).toEqual(['a', 'b', 'c']);
    expect(moveColumn(['a', 'b', 'c'], 'c', 1)).toEqual(['a', 'b', 'c']);
  });

  it('compares two reports by what would be sent', () => {
    const a = emptyDefinition('costs', costs);
    expect(sameDefinition(a, { ...a, filters: [{ field: 'planned', op: 'gte', value: null }] })).toBe(true);
    expect(sameDefinition(a, { ...a, columns: ['code'] })).toBe(false);
  });
});
