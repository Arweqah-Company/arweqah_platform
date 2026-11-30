import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { KanbanColumn } from './kanban-column';

describe('FR-234 KanbanColumn', () => {
  it('keeps the title and the count outside the scrolling list, and scrolls only the cards inside the column', () => {
    render(<KanbanColumn title="مفتوحة" count={50}>{Array.from({ length: 50 }, (_, i) => <li key={i}>بطاقة {i}</li>)}</KanbanColumn>);
    const column = screen.getByRole('region', { name: 'مفتوحة' });
    const list = screen.getByRole('list');
    expect(list.className).toContain('overflow-y-auto');
    expect(list.className).toContain('max-h-[max(20rem,calc(100dvh-20rem))]');
    expect(list).toHaveAttribute('tabindex', '0'); // a scrolling box takes the keyboard
    expect(list.contains(screen.getByRole('heading', { name: /مفتوحة/ }))).toBe(false);
    expect(column.contains(list)).toBe(true);
    expect(screen.getByText('50')).toBeInTheDocument();
  });
});
