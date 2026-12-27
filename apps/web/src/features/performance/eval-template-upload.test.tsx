import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useTemplateUpload } from './eval-template';

let finish: (rows: unknown[]) => void = () => undefined;
vi.mock('@/shared/data-exchange/read-sheet', async (original) => ({ ...(await original<object>()), readImportSheets: () => new Promise((resolve) => { finish = resolve; }) }));

describe('the upload of a filled template (FR-292)', () => {
  it('forgets a read that finishes after it was cleared', async () => {
    const { result } = renderHook(() => useTemplateUpload());
    let reading = Promise.resolve();
    act(() => { reading = result.current.read(new File(['x'], 'a.xlsx')); });
    act(() => result.current.clear());
    await act(async () => { finish([]); await reading; });
    expect(result.current.upload).toBeNull();
  });
});
