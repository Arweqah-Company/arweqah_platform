import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { samplePays } from './payments-fixtures';
import { usePaymentsImport } from './payments-import';

const wrapper = ({ children }: { children: ReactNode }) => createElement(QueryClientProvider, { client: new QueryClient() }, children);
const row = (rowNumber: number, cells: Record<string, string>) => ({ rowNumber, cells });
const DELIVERABLE = { id: '00000000-0000-4000-8000-0000000000d1', code: '1.1', name: 'التحليل' };
const page = { ...samplePays([]), contractValue: 100_000, totalAmount: 0, totalPercent: 0, deliverables: [DELIVERABLE] };

describe('Payments import (FR-286, FR-287)', () => {
  it('adds rows by amount, and refuses a missing name or amount, a deliverable not in the plan, and the row that takes the total past the contract value', () => {
    const { result } = renderHook(() => usePaymentsImport('p1', page), { wrapper });
    const [first, second, noName, noAmount, unknown, over] = result.current.prepare([
      row(2, { name: 'دفعة مقدمة', amount: '33333.33', dueOn: '2026-12-01', deliverables: '1.1' }),
      row(3, { name: 'دفعة ثانية', amount: '33333.33' }),
      row(4, { name: '', amount: '10' }),
      row(5, { name: 'بلا مبلغ', amount: '' }),
      row(6, { name: 'مخرج مجهول', amount: '10', deliverables: '9.9' }),
      row(7, { name: 'تتجاوز', amount: '50000' }),
    ]);
    expect(first?.errors).toEqual([]);
    expect(second?.errors).toEqual([]);
    for (const bad of [noName, noAmount, unknown, over]) {
      expect(bad?.run).toBeUndefined();
      expect(bad?.errors.length).toBeGreaterThanOrEqual(1);
    }
  });

  it('lists the plan deliverables as a drop-down that still accepts several numbers in one cell (FR-289)', () => {
    const { result } = renderHook(() => usePaymentsImport('p1', page), { wrapper });
    const column = result.current.columns.find((c) => c.id === 'deliverables');
    expect(column?.options).toEqual(['1.1']);
    expect(column?.open).toBe(true);
  });

  it('refuses every row when the project has no contract yet', () => {
    const { result } = renderHook(() => usePaymentsImport('p1', { ...page, hasContract: false, contractValue: null, totalAmount: null }), { wrapper });
    const [only] = result.current.prepare([row(2, { name: 'دفعة', amount: '10' })]);
    expect(only?.run).toBeUndefined();
  });
});
