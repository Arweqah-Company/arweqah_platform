import { CorePermission, type TaskCalendarRowDto } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { usePermissions } from '@/core/permissions/can';
import { errorMessage } from '@/shared/lib/error-message';
import { Alert, Button, Dialog, Input } from '@/shared/ui';
import { useSetDayTime } from '../api';
import { clockText, readDayTime } from '../details/time-rules';
import { ltr } from './week-days';

const STEPS = [30, 60, 120];

interface RowProps {
  task: TaskCalendarRowDto;
  day: string;
  value: string;
  open: boolean;
  onChange: (text: string) => void;
}

/** One task on the picked day: type its time, or add to it with a button. */
function TaskTime({ task, day, value, open, onChange }: RowProps) {
  const { t } = useTranslation('tasks');
  const read = readDayTime(value);
  const problem = read.problem && t(`time.errors.${read.problem}`);
  return (
    <li className="rounded-2xl border border-neutral-200 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="min-w-40 flex-1 text-sm font-medium">{task.title}<span dir="ltr" className="ms-2 text-xs font-normal text-muted">{task.number}</span></span>
        <Input type="text" dir="ltr" inputMode="decimal" placeholder="0:00" className="w-24 text-center tabular-nums" aria-label={t('hours.cell', { task: task.title, day })} aria-invalid={!!problem} disabled={!open} value={value} onChange={(e) => onChange(e.target.value)} />
      </div>
      {open && (
        <div className="mt-2 flex flex-wrap gap-2">
          {STEPS.map((m) => <Button key={m} variant="soft" size="sm" aria-label={t('hours.addStep', { time: clockText(m), task: task.title })} onClick={() => onChange(clockText((read.minutes ?? 0) + m))}><span dir="ltr">+{clockText(m)}</span></Button>)}
          {value && <Button variant="ghost" size="sm" onClick={() => onChange('')}>{t('hours.clear')}</Button>}
        </div>
      )}
      {problem && <p role="alert" className="mt-1 text-xs text-danger-text">{problem}</p>}
    </li>
  );
}

/** The boxes of one day and saving the ones that changed. */
function useDay(day: string, tasks: TaskCalendarRowDto[], onDone: () => void) {
  const { t } = useTranslation('tasks');
  const set = useSetDayTime();
  const [typed, setTyped] = useState<Record<string, string>>({});
  const saved = (task: TaskCalendarRowDto) => task.days[day] ?? 0;
  const value = (task: TaskCalendarRowDto) => typed[task.id] ?? (saved(task) ? clockText(saved(task)) : '');
  const changed = tasks.filter((x) => typed[x.id] !== undefined && readDayTime(value(x)).minutes !== saved(x));
  const save = async () => {
    try {
      for (const x of changed) await set.mutateAsync({ id: x.id, workedOn: day, minutes: readDayTime(value(x)).minutes! });
      toast.success(t('time.done'));
      onDone();
    } catch {
      /* shown in the dialog */
    }
  };
  const total = tasks.reduce((sum, x) => sum + (readDayTime(value(x)).minutes ?? 0), 0);
  const ready = changed.length > 0 && changed.every((x) => readDayTime(value(x)).minutes !== null);
  return { value, total, ready, save, error: set.error, busy: set.isPending, type: (id: string, text: string) => setTyped((old) => ({ ...old, [id]: text })) };
}

/** A day picked on the calendar: every task that existed that day, each with its own box (FR-301). */
export function DayDialog({ day, today, tasks, onClose }: { day: string; today: string; tasks: TaskCalendarRowDto[]; onClose: () => void }) {
  const { t } = useTranslation('tasks');
  const { t: tc } = useTranslation();
  const mayLog = usePermissions().can(CorePermission.TasksLogTime) && day <= today;
  const shown = tasks.filter((x) => x.days[day] || (x.canLogTime && day >= x.firstDay));
  const form = useDay(day, shown, onClose);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()} title={t('hours.dayTitle', { day: ltr(day) })} description={t('hours.dayDescription')}>
      <div className="flex flex-col gap-4">
        {form.error && <Alert>{errorMessage(tc, form.error)}</Alert>}
        {shown.length === 0 ? <Alert tone="info">{t('hours.dayClosed')}</Alert> : (
          <ul className="flex max-h-[50vh] flex-col gap-2 overflow-y-auto">
            {shown.map((x) => <TaskTime key={x.id} task={x} day={day} value={form.value(x)} open={mayLog && x.canLogTime && day >= x.firstDay} onChange={(text) => form.type(x.id, text)} />)}
          </ul>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <strong className="text-sm">{t('hours.daySum')}: <span dir="ltr" className="tabular-nums">{clockText(form.total)}</span></strong>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={onClose}>{tc('actions.cancel')}</Button>
            {mayLog && <Button disabled={!form.ready || form.busy} onClick={() => void form.save()}>{t('time.confirm')}</Button>}
          </div>
        </div>
      </div>
    </Dialog>
  );
}
