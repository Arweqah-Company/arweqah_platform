import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { useProjectsImport } from './projects-import';

const wrapper = ({ children }: { children: ReactNode }) => createElement(QueryClientProvider, { client: new QueryClient() }, children);
const row = (rowNumber: number, cells: Record<string, string>) => ({ rowNumber, cells });

describe('Projects import (FR-286)', () => {
  it('accepts a project with or without a contract, and refuses a missing name, a half contract, a bad date and a repeated name or code', () => {
    const { result } = renderHook(() => useProjectsImport(), { wrapper });
    const [plain, withContract, noName, halfContract, badDate, repeatedName, repeatedCode, reversed] = result.current.prepare([
      row(2, { name: 'مشروع النقل', zohoCode: 'Z-1' }),
      row(3, { name: 'مشروع المياه', zohoCode: 'Z-2', contractNo: 'C-1', contractValue: '120000', vatPercent: '15', startDate: '2026-12-01', endDate: '2027-11-30' }),
      row(4, { name: '' }),
      row(5, { name: 'مشروع الطاقة', contractNo: 'C-2' }),
      row(6, { name: 'مشروع الاتصالات', startDate: '2026-13-45' }),
      row(7, { name: 'مشروع النقل' }),
      row(8, { name: 'مشروع آخر', zohoCode: 'Z-1' }),
      row(9, { name: 'مشروع معكوس', startDate: '2027-01-01', endDate: '2026-01-01' }),
    ]);
    expect(plain?.errors).toEqual([]);
    expect(withContract?.errors).toEqual([]);
    expect(plain?.run).toBeTypeOf('function');
    for (const bad of [noName, halfContract, badDate, repeatedName, repeatedCode, reversed]) {
      expect(bad?.run).toBeUndefined();
      expect(bad?.errors.length).toBeGreaterThanOrEqual(1);
    }
  });

  it('offers the template columns in the order of the form, the project then its contract', () => {
    const { result } = renderHook(() => useProjectsImport(), { wrapper });
    expect(result.current.columns.map((c) => c.id)).toEqual(['name', 'zohoCode', 'manager', 'portfolio', 'client', 'startDate', 'endDate', 'contractNo', 'signedOn', 'contractValue', 'vatPercent', 'party', 'ourRole']);
    expect(result.current.columns.filter((c) => c.required).map((c) => c.id)).toEqual(['name']);
  });

  it('gives every select of the form its list in the template: manager, portfolio, client (open to a new name) and our role (FR-289)', () => {
    const { result } = renderHook(() => useProjectsImport(), { wrapper });
    const by = (id: string) => result.current.columns.find((c) => c.id === id);
    expect(by('manager')?.options).toBeDefined();
    expect(by('manager')?.open).toBeUndefined();
    expect(by('portfolio')?.options).toBeDefined();
    expect(by('client')?.open).toBe(true);
    expect(by('ourRole')?.options?.length).toBeGreaterThan(0);
  });
});
