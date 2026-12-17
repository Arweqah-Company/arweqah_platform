import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react';
import type { ProjectCostsDto } from '@arweqah-platform/shared';
import { createElement, type ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { useBudgetImport } from './budget-import';

const wrapper = ({ children }: { children: ReactNode }) => createElement(QueryClientProvider, { client: new QueryClient() }, children);
const data = {
  figures: {},
  lines: [{ deliverableId: 'd1', expenseItemId: '00000000-0000-4000-8000-0000000000a1' }],
  deliverables: [{ id: 'd1', code: '1', name: 'الأول' }, { id: 'd2', code: '2.1', name: 'الثاني' }],
  catalog: [{ id: '00000000-0000-4000-8000-0000000000a1', name: 'سفر', path: ['مصروفات تشغيل', 'انتقالات', 'سفر'] }, { id: '00000000-0000-4000-8000-0000000000a2', name: 'إقامة', path: ['مصروفات تشغيل', 'انتقالات', 'إقامة'] }],
} as unknown as ProjectCostsDto;
const row = (rowNumber: number, cells: Record<string, string>) => ({ rowNumber, cells });
const PATH = 'مصروفات تشغيل › انتقالات › ';

describe('Budget import (FR-286)', () => {
  it('adds new lines, and refuses an unknown deliverable, an item already on the deliverable, a repeated row, a missing amount and «spent» without its amount', () => {
    const { result } = renderHook(() => useBudgetImport('p1', data), { wrapper });
    const [ok, byName, noDeliverable, taken, repeated, noAmount, spentNoAmount] = result.current.prepare([
      row(2, { deliverable: '2.1', item: `${PATH}إقامة`, planned: '1500', beneficiary: 'فندق' }),
      row(3, { deliverable: '2.1', item: 'سفر', planned: '800.50', stage: 'مخطط' }),
      row(4, { deliverable: '9.9', item: 'سفر', planned: '10' }),
      row(5, { deliverable: '1', item: 'سفر', planned: '10' }),
      row(6, { deliverable: '2.1', item: `${PATH}إقامة`, planned: '20' }),
      row(7, { deliverable: '1', item: `${PATH}إقامة` }),
      row(8, { deliverable: '1', item: `${PATH}إقامة`, planned: '30', stage: 'مصروف' }),
    ]);
    expect(ok?.errors).toEqual([]);
    expect(ok?.run).toBeTypeOf('function');
    expect(byName?.errors).toEqual([]);
    for (const bad of [noDeliverable, taken, repeated, noAmount, spentNoAmount]) {
      expect(bad?.run).toBeUndefined();
      expect(bad?.errors.length).toBeGreaterThanOrEqual(1);
    }
  });
});
