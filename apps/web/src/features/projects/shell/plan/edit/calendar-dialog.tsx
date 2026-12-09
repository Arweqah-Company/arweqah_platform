import { calendarProblem, type PlanCalendarDto } from '@arweqah-platform/shared';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatDate } from '@/shared/lib/format-date';
import { Alert, Button, DateInput, Dialog, DialogFooter, FormField, Input, RowAction } from '@/shared/ui';
import { TrashBin } from '@/shared/ui/trash-bin-icon';

interface Props {
  open: boolean;
  calendar: PlanCalendarDto;
  onChange: (next: PlanCalendarDto) => void;
  onClose: () => void;
}

const WEEK = [0, 1, 2, 3, 4, 5, 6] as const;
const dayOfWeek = (iso: string) => new Date(`${iso}T00:00:00Z`).getUTCDay();

/** The weekdays that are worked: one button each, at least one stays on, and a holiday on a day that is switched off is dropped (it would change nothing). */
function WorkDays({ calendar, onChange, error }: { calendar: PlanCalendarDto; onChange: (next: PlanCalendarDto) => void; error: (code: string | null) => void }) {
  const { t } = useTranslation('projects');
  const toggle = (day: number) => {
    const on = calendar.workDays.includes(day);
    if (on && calendar.workDays.length === 1) return error('PLN-24');
    error(null);
    const workDays = on ? calendar.workDays.filter((d) => d !== day) : [...calendar.workDays, day].sort();
    onChange({ workDays, holidays: calendar.holidays.filter((h) => workDays.includes(dayOfWeek(h.day))) });
  };
  return (
    <div role="group" aria-label={t('plan.calendar.workDays')} className="flex flex-wrap gap-2">
      {WEEK.map((d) => <Button key={d} variant={calendar.workDays.includes(d) ? 'primary' : 'secondary'} size="sm" aria-pressed={calendar.workDays.includes(d)} onClick={() => toggle(d)}>{t(`plan.calendar.day.${d}`)}</Button>)}
    </div>
  );
}

/** «Calendar»: the working weekdays and the holidays of the project (Sunday to Thursday by default). Every duration, lag and float counts only these days; dates already typed stay on their days. Each change is in the working copy at once and is kept with the plan. */
export function CalendarDialog({ open, calendar, onChange, onClose }: Props) {
  const { t } = useTranslation('projects');
  const [day, setDay] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const add = () => {
    const next = { ...calendar, holidays: [...calendar.holidays, { day, name: name.trim() || t('plan.calendar.defaultName') }].sort((a, b) => (a.day < b.day ? -1 : 1)) };
    const problem = /^\d{4}-\d{2}-\d{2}$/.test(day) ? calendarProblem(next) : { code: 'PLAN_CAL_DATE' };
    if (problem) return setError(problem.code);
    setError(null);
    onChange(next);
    setDay('');
    setName('');
  };
  const sorted = [...calendar.holidays].sort((a, b) => (a.day < b.day ? -1 : 1));
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()} title={t('plan.calendar.title')} wide>
      <div className="flex flex-col gap-4">
        <div><b className="text-sm">{t('plan.calendar.workDays')}</b><div className="mt-2"><WorkDays calendar={calendar} onChange={onChange} error={setError} /></div></div>
        <div>
          <b className="text-sm">{t('plan.calendar.holidays')}</b>
          {sorted.length === 0 && <p className="mt-2 text-sm text-muted">{t('plan.calendar.none')}</p>}
          <ul className="mt-2 flex flex-col divide-y divide-neutral-200 rounded-2xl border border-neutral-200">
            {sorted.map((h) => (
              <li key={h.day} className="flex items-center gap-3 px-3 py-2 text-sm">
                <span dir="ltr" className="font-medium">{formatDate(h.day)}</span>
                <span className="text-xs text-muted">{t(`plan.calendar.day.${dayOfWeek(h.day)}`)}</span>
                <span className="grow">{h.name}</span>
                <RowAction label={t('plan.calendar.remove', { day: h.day })} icon={TrashBin} danger onClick={() => { setError(null); onChange({ ...calendar, holidays: calendar.holidays.filter((x) => x.day !== h.day) }); }} />
              </li>
            ))}
          </ul>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <div className="w-44"><FormField label={t('plan.calendar.date')}>{(p) => <DateInput {...p} value={day} onChange={(e) => setDay(e.target.value)} />}</FormField></div>
          <div className="min-w-48 grow"><FormField label={t('plan.calendar.name')}>{(p) => <Input {...p} value={name} onChange={(e) => setName(e.target.value)} />}</FormField></div>
          <Button variant="secondary" onClick={add}><Plus className="size-4" aria-hidden />{t('plan.calendar.add')}</Button>
        </div>
        {error && <Alert tone="danger">{t(`plan.calendar.error.${error}`)}</Alert>}
        <Alert tone="info">{t('plan.calendar.note')}</Alert>
      </div>
      <DialogFooter><Button onClick={onClose}>{t('plan.calendar.done')}</Button></DialogFooter>
    </Dialog>
  );
}
