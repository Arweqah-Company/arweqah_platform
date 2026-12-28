import { riyadhToday, type TaskCalendarRowDto } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shared/lib/cn';
import { formatNumber } from '@/shared/lib/format-number';
import { Alert, ListCard } from '@/shared/ui';
import { useTaskCalendar } from '../api';
import { clockText } from '../details/time-rules';
import { DayDialog } from './day-dialog';
import { toHours } from './hours-columns';
import { PeriodBar } from './period-bar';
import { addDays, addMonths, monthDays, monthStart, useWeekdays, weekdayOf } from './week-days';

const minutesOn = (tasks: TaskCalendarRowDto[], day: string) => tasks.reduce((sum, x) => sum + (x.days[day] ?? 0), 0);

function DayCell({ day, minutes, today, onPick }: { day: string; minutes: number; today: string; onPick: (day: string) => void }) {
  const { t } = useTranslation('tasks');
  return (
    <button
      type="button"
      disabled={day > today}
      aria-label={t('hours.dayButton', { day, time: clockText(minutes) })}
      onClick={() => onPick(day)}
      className={cn('flex min-h-20 flex-col items-center justify-between rounded-xl border p-2 text-sm transition-colors enabled:hover:border-link disabled:opacity-45', day === today ? 'border-link bg-petrol-50' : 'border-neutral-200 bg-white')}
    >
      <span dir="ltr" className="self-start text-xs text-muted">{day.slice(8)}</span>
      <strong dir="ltr" className="tabular-nums">{minutes ? clockText(minutes) : ''}</strong>
    </button>
  );
}

/** A month of my hours: a day opens what was logged on it and adds more (FR-301). */
export function MonthView() {
  const { t } = useTranslation('tasks');
  const today = riyadhToday();
  const [first, setFirst] = useState(() => monthStart(today));
  const [picked, setPicked] = useState<string | null>(null);
  const weekdays = useWeekdays();
  const days = monthDays(first);
  const query = useTaskCalendar(first, addDays(addMonths(first, 1), -1));
  const tasks = query.data?.tasks ?? [];
  const total = days.reduce((sum, d) => sum + minutesOn(tasks, d), 0);
  return (
    <ListCard>
      <PeriodBar
        label={first.slice(0, 7)}
        previous={{ label: t('hours.previousMonth'), go: () => setFirst(addMonths(first, -1)) }}
        next={{ label: t('hours.nextMonth'), go: () => setFirst(addMonths(first, 1)), disabled: addMonths(first, 1) > today }}
        picker={{ label: t('hours.pickMonth'), value: first, max: today, go: (day) => setFirst(monthStart(day)) }}
        start={<strong className="text-sm">{t('hours.monthSum', { hours: formatNumber(toHours(total)) })}</strong>}
      />
      {query.isError && <Alert>{t('hours.loadFailed')}</Alert>}
      <div className="grid grid-cols-7 gap-1 p-3 sm:gap-2 sm:p-5">
        {weekdays.map((name) => <span key={name} className="truncate text-center text-xs font-bold text-muted">{name}</span>)}
        {Array.from({ length: weekdayOf(first) }, (_, i) => <span key={i} />)}
        {days.map((d) => <DayCell key={d} day={d} minutes={minutesOn(tasks, d)} today={today} onPick={setPicked} />)}
      </div>
      {picked && <DayDialog day={picked} today={today} tasks={tasks} onClose={() => setPicked(null)} />}
    </ListCard>
  );
}
