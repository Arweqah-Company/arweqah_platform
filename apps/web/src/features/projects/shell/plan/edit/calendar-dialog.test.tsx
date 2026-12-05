import type { PlanCalendarDto } from '@arweqah-platform/shared';
import { fireEvent, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { renderPage } from '../../../../../../test/render';
import { CalendarDialog } from './calendar-dialog';

const START: PlanCalendarDto = { workDays: [0, 1, 2, 3, 4], holidays: [{ day: '2026-12-09', name: 'يوم التأسيس' }] };

function Harness({ onChange }: { onChange: (c: PlanCalendarDto) => void }) {
  const [calendar, setCalendar] = useState(START);
  return <CalendarDialog open calendar={calendar} onChange={(c) => { setCalendar(c); onChange(c); }} onClose={() => undefined} />;
}

describe('The plan calendar window (FR-266)', () => {
  it('FR-266: shows the working days and the holidays, adds a holiday and deletes one', async () => {
    const seen = vi.fn();
    renderPage(<Harness onChange={seen} />);
    expect(await screen.findByText('يوم التأسيس')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'الأحد' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'الجمعة' })).toHaveAttribute('aria-pressed', 'false');
    fireEvent.change(screen.getByLabelText('التاريخ'), { target: { value: '2026-12-15' } });
    fireEvent.change(screen.getByLabelText('الإجازة'), { target: { value: 'عطلة' } });
    fireEvent.click(screen.getByRole('button', { name: 'إضافة' }));
    expect(seen).toHaveBeenLastCalledWith({ workDays: [0, 1, 2, 3, 4], holidays: [{ day: '2026-12-09', name: 'يوم التأسيس' }, { day: '2026-12-15', name: 'عطلة' }] });
    fireEvent.click(screen.getByRole('button', { name: 'حذف إجازة 2026-12-09' }));
    expect(seen).toHaveBeenLastCalledWith({ workDays: [0, 1, 2, 3, 4], holidays: [{ day: '2026-12-15', name: 'عطلة' }] });
  });

  it('FR-266: refuses a holiday on a weekly day off (PLN-25) and a repeated one (PLN-26), and keeps at least one working day (PLN-24)', async () => {
    renderPage(<Harness onChange={() => undefined} />);
    await screen.findByText('يوم التأسيس');
    const add = (day: string) => { fireEvent.change(screen.getByLabelText('التاريخ'), { target: { value: day } }); fireEvent.click(screen.getByRole('button', { name: 'إضافة' })); };
    add('2026-12-11'); // a Friday
    expect(await screen.findByText(/PLN-25/)).toBeInTheDocument();
    add('2026-12-09');
    expect(await screen.findByText(/PLN-26/)).toBeInTheDocument();
    for (const day of ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس']) fireEvent.click(screen.getByRole('button', { name: day }));
    expect(await screen.findByText(/PLN-24/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'الخميس' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('FR-266: switching a weekday off drops the holidays that fell on it', async () => {
    const seen = vi.fn();
    renderPage(<Harness onChange={seen} />);
    await screen.findByText('يوم التأسيس');
    fireEvent.click(screen.getByRole('button', { name: 'الأربعاء' })); // 2026-12-09 is a Wednesday
    expect(seen).toHaveBeenLastCalledWith({ workDays: [0, 1, 2, 4], holidays: [] });
  });
});
