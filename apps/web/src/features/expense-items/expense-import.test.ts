import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { parsePath, useExpenseImport } from './expense-import';

const wrapper = ({ children }: { children: ReactNode }) => createElement(QueryClientProvider, { client: new QueryClient() }, children);

describe('Expense items import (FR-261)', () => {
  it('reads a path written with › or > or /', () => {
    expect(parsePath('طابع › مجموعة')).toEqual(['طابع', 'مجموعة']);
    expect(parsePath('طابع>مجموعة / فرع')).toEqual(['طابع', 'مجموعة', 'فرع']);
    expect(parsePath('')).toEqual([]);
  });

  it('accepts a stamp without a parent and a group with its stamp, and flags a wrong level, a missing name and an unknown level with the row', () => {
    const { result } = renderHook(() => useExpenseImport(), { wrapper });
    const rows = [
      { rowNumber: 2, cells: { parent: '', name: 'مصاريف جديدة', level: 'طابع' } },
      { rowNumber: 3, cells: { parent: 'مصاريف جديدة', name: 'ضيافة', level: 'مجموعة' } },
      { rowNumber: 4, cells: { parent: '', name: 'بند بلا أب', level: 'بند' } },
      { rowNumber: 5, cells: { parent: '', name: '', level: 'طابع' } },
      { rowNumber: 6, cells: { parent: '', name: 'اسم', level: 'مستوى غريب' } },
    ];
    const [stamp, group, wrongLevel, noName, unknown] = result.current.prepare(rows);
    expect(stamp?.errors).toEqual([]);
    expect(stamp?.run).toBeTypeOf('function');
    expect(group?.errors).toEqual([]);
    expect(wrongLevel?.run).toBeUndefined();
    expect(wrongLevel?.errors.length).toBeGreaterThan(0);
    expect(noName?.run).toBeUndefined();
    expect(unknown?.run).toBeUndefined();
  });
});
