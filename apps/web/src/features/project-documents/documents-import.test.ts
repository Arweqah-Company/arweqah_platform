import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { useDocumentsImport } from './documents-import';

const wrapper = ({ children }: { children: ReactNode }) => createElement(QueryClientProvider, { client: new QueryClient() }, children);

describe('Document types import (FR-259)', () => {
  it('accepts a section by its name or number, and flags an unknown section, a missing name and a bad yes/no with the row', () => {
    const { result } = renderHook(() => useDocumentsImport(), { wrapper });
    const rows = [
      { rowNumber: 2, cells: { section: '03 - الإدارة المالية', name: 'ميزانية', description: 'وصف', required: 'نعم' } },
      { rowNumber: 3, cells: { section: '5', name: 'وثيقة', description: '', required: '' } },
      { rowNumber: 4, cells: { section: 'قسم غير موجود', name: 'وثيقة', description: '', required: '' } },
      { rowNumber: 5, cells: { section: '1', name: '', description: '', required: 'ربما' } },
    ];
    const [ok, byNumber, unknown, bad] = result.current.prepare(rows);
    expect(ok?.errors).toEqual([]);
    expect(ok?.run).toBeTypeOf('function');
    expect(byNumber?.errors).toEqual([]);
    expect(unknown?.run).toBeUndefined();
    expect(bad?.run).toBeUndefined();
    expect(bad?.errors.length).toBeGreaterThanOrEqual(2);
  });
});
