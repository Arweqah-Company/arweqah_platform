import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { useClientsImport } from './clients-import';

const wrapper = ({ children }: { children: ReactNode }) => createElement(QueryClientProvider, { client: new QueryClient() }, children);

describe('Clients import (FR-258)', () => {
  it('accepts valid rows (e-mail and phone optional), and flags a missing name, a bad e-mail and a repeated name with the row', () => {
    const { result } = renderHook(() => useClientsImport(), { wrapper });
    const rows = [
      { rowNumber: 2, cells: { name: 'وزارة النقل', email: 'pm@mot.example', phone: '0112345601' } },
      { rowNumber: 3, cells: { name: 'هيئة التطوع', email: '', phone: '' } },
      { rowNumber: 4, cells: { name: '', email: 'x', phone: '' } },
      { rowNumber: 5, cells: { name: 'وزارة النقل', email: '', phone: '' } },
    ];
    const [ok, noContact, bad, repeated] = result.current.prepare(rows);
    expect(ok?.errors).toEqual([]);
    expect(ok?.run).toBeTypeOf('function');
    expect(noContact?.errors).toEqual([]);
    expect(bad?.run).toBeUndefined();
    expect(bad?.errors.length).toBeGreaterThanOrEqual(1);
    expect(repeated?.run).toBeUndefined();
    expect(repeated?.errors.join(' ')).toContain('وزارة النقل');
  });
});
