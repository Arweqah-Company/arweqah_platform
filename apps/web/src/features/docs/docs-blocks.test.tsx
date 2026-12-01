import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ManualBlocks } from './docs-blocks';

describe('The manual\'s tables', () => {
  it('are a keyboard-reachable named region, so a table wider than the screen can be scrolled without a mouse (axe: scrollable-region-focusable)', () => {
    render(<ManualBlocks blocks={[{ table: { head: [['الإجراء'], ['الصلاحية']], rows: [[['حلّ'], [{ code: 'tickets.fix_live' }]]] } }]} />);
    const region = screen.getByRole('region', { name: 'الإجراء / الصلاحية' });
    expect(region).toHaveAttribute('tabindex', '0');
    expect(region.querySelector('table')).not.toBeNull();
  });

  it('still has a name when every header cell is empty (a localized fallback)', () => {
    render(<ManualBlocks blocks={[{ table: { head: [[], []], rows: [[['a'], ['b']]] } }]} />);
    expect(screen.getByRole('region', { name: 'جدول' })).toHaveAttribute('tabindex', '0');
  });
});
