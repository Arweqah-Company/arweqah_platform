import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { SuggestInput } from './suggest-input';

function Harness() {
  const [v, setV] = useState('');
  return <SuggestInput aria-label="unit" value={v} onValueChange={setV} suggestions={['مخرج', 'متدرب', 'ورشة', '%']} />;
}

const box = () => screen.getByRole('combobox', { name: 'unit' });

describe('SuggestInput', () => {
  it('lists the examples on focus, fills the box on a click, and keeps free typing', async () => {
    render(<Harness />);
    fireEvent.focus(box());
    expect(await screen.findAllByRole('option')).toHaveLength(4);
    fireEvent.click(screen.getByRole('option', { name: 'ورشة' }));
    expect(box()).toHaveValue('ورشة');
    fireEvent.change(box(), { target: { value: 'مت' } });
    expect((await screen.findAllByRole('option')).map((o) => o.textContent)).toEqual(['متدرب']);
    fireEvent.change(box(), { target: { value: 'كتاب' } });
    expect(box()).toHaveValue('كتاب');
    expect(screen.queryByRole('option')).toBeNull();
  });

  it('picks with the arrow keys and Enter', async () => {
    render(<Harness />);
    fireEvent.focus(box());
    await screen.findAllByRole('option');
    fireEvent.keyDown(box(), { key: 'ArrowDown' });
    fireEvent.keyDown(box(), { key: 'ArrowDown' });
    fireEvent.keyDown(box(), { key: 'Enter' });
    expect(box()).toHaveValue('متدرب');
  });
});
