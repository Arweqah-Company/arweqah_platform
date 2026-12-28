import type { TaskCalendarRowDto } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { Input } from '@/shared/ui';
import { useSetDayTime } from '../api';
import { clockText, readDayTime } from '../details/time-rules';

/** One day of one task: typing replaces that day's time, emptying it clears it. Saved on leaving the box or Enter. */
export function WeekCell({ task, day, open }: { task: TaskCalendarRowDto; day: string; open: boolean }) {
  const { t } = useTranslation('tasks');
  const { t: tc } = useTranslation();
  const set = useSetDayTime();
  const saved = task.days[day] ?? 0;
  const [typed, setTyped] = useState<string | null>(null);
  const value = typed ?? (saved ? clockText(saved) : '');
  const read = readDayTime(value);
  const problem = read.problem && t(`time.errors.${read.problem}`);
  const save = () => {
    if (typed === null || read.minutes === null) return;
    if (read.minutes === saved) return setTyped(null);
    set.mutate({ id: task.id, workedOn: day, minutes: read.minutes }, { onSuccess: () => setTyped(null), onError: (error) => toast.error(errorMessage(tc, error)) });
  };
  return (
    <>
      <Input
        type="text"
        dir="ltr"
        className="w-20 text-center tabular-nums"
        aria-label={t('hours.cell', { task: task.title, day })}
        aria-invalid={!!problem}
        title={problem ?? undefined}
        disabled={!open || set.isPending}
        value={value}
        onChange={(e) => setTyped(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => e.key === 'Enter' && save()}
      />
      {problem && <span role="alert" className="mt-1 block text-xs text-danger-text">{problem}</span>}
    </>
  );
}
