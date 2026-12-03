import { EXPENSE_STAGES, type ExpenseItemDto } from '@arweqah-platform/shared';
import { describe, expect, it } from 'vitest';
import { expenseTotals, narrowExpenses, parentsOf } from './expense-tree';

const node = (over: Partial<ExpenseItemDto>): ExpenseItemDto => ({ id: 'x', parentId: null, level: 1, name: 'x', code: '1', path: ['x'], childrenCount: 0, selectable: false, projects: 0, budget: 0, spent: 0, byStage: EXPENSE_STAGES.map((stage) => ({ stage, count: 0, amount: 0 })), ...over });
const ITEMS = [
  node({ id: 's', name: 'طابع', childrenCount: 2 }),
  node({ id: 'g', parentId: 's', level: 2, name: 'مجموعة', childrenCount: 1 }),
  node({ id: 'i', parentId: 'g', level: 3, name: 'بند مستخدم', selectable: true, budget: 500, spent: 100, projects: 1 }),
  node({ id: 'd', parentId: 's', level: 2, name: 'مجموعة مباشرة', selectable: true }),
];
const ids = (rows: ExpenseItemDto[]) => rows.map((n) => n.id);
const none = new Set<string>();

describe('Expense items tree (FR-261)', () => {
  it('shows a node only when every ancestor is open', () => {
    expect(ids(narrowExpenses(ITEMS, { term: '' }, 'tree', none))).toEqual(['s']);
    expect(ids(narrowExpenses(ITEMS, { term: '' }, 'tree', new Set(['s'])))).toEqual(['s', 'g', 'd']);
    expect(ids(narrowExpenses(ITEMS, { term: '' }, 'tree', new Set(['s', 'g'])))).toEqual(['s', 'g', 'i', 'd']);
  });

  it('a search, level or usage filter keeps the matches with all their ancestors, closed or not', () => {
    expect(ids(narrowExpenses(ITEMS, { term: 'مستخدم' }, 'tree', none))).toEqual(['s', 'g', 'i']);
    expect(ids(narrowExpenses(ITEMS, { term: '', level: '2' }, 'tree', none))).toEqual(['s', 'g', 'd']);
    expect(ids(narrowExpenses(ITEMS, { term: '', usage: 'unused' }, 'tree', none))).toEqual(['s', 'g', 'd']);
    expect(ids(narrowExpenses(ITEMS, { term: '', usage: 'used' }, 'flat', none))).toEqual(['i']);
  });

  it('counts the cards over the pickable nodes only', () => {
    expect(expenseTotals(ITEMS)).toMatchObject({ used: 1, selectable: 2, nodes: 4, budget: 500, spent: 100 });
    expect(expenseTotals(ITEMS).top?.id).toBe('i');
    expect(expenseTotals([]).top).toBeUndefined();
    expect(parentsOf(ITEMS)).toEqual(['s', 'g']);
  });
});
