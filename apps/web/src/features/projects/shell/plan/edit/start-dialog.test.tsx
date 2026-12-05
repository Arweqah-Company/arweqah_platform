import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderPage } from '../../../../../../test/render';
import { StartDialog } from './start-dialog';

describe('project start window (FR-266)', () => {
  it('shows the error the check returns and keeps the window open; closes when applied', async () => {
    const onClose = vi.fn();
    const onSave = vi.fn().mockReturnValueOnce({ code: 'PLN-20' }).mockReturnValueOnce(null);
    renderPage(<StartDialog open start="2026-12-04" onSave={onSave} onClose={onClose} />);
    fireEvent.click(screen.getByRole('button', { name: /حفظ|Save/ }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /حفظ|Save/ }));
    expect(onSave).toHaveBeenCalledTimes(2);
    expect(onClose).toHaveBeenCalled();
  });
});
