import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { FormField, Input } from '../ui';
import { useSubmitGuard } from './use-submit-guard';

function Form({ save }: { save: () => void }) {
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const guard = useSubmitGuard({ name: name.trim().length < 2 ? 'Name is too short' : undefined, date: date ? undefined : 'Pick a date' });
  return (
    <div role="dialog">
      <FormField label="Name *" error={guard.error('name')}>{(p) => <Input {...p} value={name} onChange={(e) => setName(e.target.value)} />}</FormField>
      <FormField label="Date *" error={guard.error('date')}>{(p) => <Input {...p} value={date} onChange={(e) => setDate(e.target.value)} />}</FormField>
      <button onClick={guard.run(save)}>Save</button>
    </div>
  );
}

describe('useSubmitGuard: each problem under its own field (FR-281)', () => {
  it('says nothing before the first attempt, and the save button is never disabled', () => {
    render(<Form save={vi.fn()} />);
    expect(screen.queryByText('Name is too short')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
  });

  it('shows every wrong field’s message under that field, does not save, and focuses the first wrong field', () => {
    const save = vi.fn();
    render(<Form save={save} />);
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    const name = screen.getByLabelText('Name *');
    expect(name).toHaveAttribute('aria-invalid', 'true');
    expect(name).toHaveAccessibleDescription('Name is too short');
    expect(screen.getByLabelText('Date *')).toHaveAccessibleDescription('Pick a date');
    expect(name).toHaveFocus();
    expect(save).not.toHaveBeenCalled();
  });

  it('a message goes by itself as the field is fixed, and saving works once nothing is wrong', () => {
    const save = vi.fn();
    render(<Form save={save} />);
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    fireEvent.change(screen.getByLabelText('Name *'), { target: { value: 'Ali' } });
    expect(screen.queryByText('Name is too short')).not.toBeInTheDocument();
    expect(screen.getByText('Pick a date')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Date *'), { target: { value: '2026-12-01' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(save).toHaveBeenCalledTimes(1);
  });
});

describe('FormField: the required star is red but stays in the label’s name', () => {
  it('draws the star in the error colour and keeps «Name *» as the accessible name', () => {
    render(<FormField label="Name *">{(p) => <Input {...p} />}</FormField>);
    expect(screen.getByLabelText('Name *')).toBeInTheDocument();
    expect(screen.getByText('*')).toHaveClass('text-danger-text');
  });

  it('a label with no star has none', () => {
    render(<FormField label="Notes">{(p) => <Input {...p} />}</FormField>);
    expect(screen.queryByText('*')).not.toBeInTheDocument();
  });
});
