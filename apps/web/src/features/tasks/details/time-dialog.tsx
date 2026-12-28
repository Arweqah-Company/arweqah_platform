import { riyadhToday, type MyTimeEntryDto } from '@arweqah-platform/shared';
import { PenLine } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { useLiveError } from '@/shared/lib/live-validation';
import { Alert, Button, DateInput, Dialog, FormField, Input, RowAction } from '@/shared/ui';
import { TrashBin } from '@/shared/ui/trash-bin-icon';
import { useChangeTime, useDeleteTime, useLogTime, useMyTime } from '../api';
import { clockText, DAY_MINUTES, parseDuration } from './time-rules';

const PRESETS = [15, 30, 60, 120];

interface Draft {
  text: string;
  day: string;
  /** The entry being changed; empty = a new one. */
  entryId?: string;
}

function TimeBox({ value, onChange }: { value: string; onChange: (text: string) => void }) {
  const { t } = useTranslation('tasks');
  const minutes = parseDuration(value);
  const live = useLiveError(value, () => (minutes === null ? t('time.errors.format') : minutes === 0 ? t('time.errors.empty') : minutes > DAY_MINUTES ? t('time.errors.tooLong') : undefined));
  return (
    <div className="flex flex-col gap-2">
      <FormField label={`${t('time.worked')} *`} hint={t('time.workedHint')} error={live.error}>
        {(p) => <Input {...p} type="text" dir="ltr" aria-required autoFocus value={value} onBlur={live.onBlur} onChange={(e) => onChange(e.target.value)} />}
      </FormField>
      <div className="flex flex-wrap gap-2">
        {PRESETS.map((m) => <Button key={m} variant="soft" size="sm" onClick={() => onChange(clockText(m))}><span dir="ltr">{clockText(m)}</span></Button>)}
      </div>
    </div>
  );
}

function MyEntries({ taskId, onEdit }: { taskId: string; onEdit: (entry: MyTimeEntryDto) => void }) {
  const { t } = useTranslation('tasks');
  const { t: tc } = useTranslation();
  const entries = useMyTime(taskId);
  const remove = useDeleteTime(taskId);
  if (!entries.data?.length) return null;
  const drop = (id: string) => remove.mutate(id, { onError: (error) => toast.error(errorMessage(tc, error)) });
  return (
    <section aria-label={t('time.mine')} className="border-t border-neutral-200 pt-3">
      <h3 className="mb-1 text-sm font-bold">{t('time.mine')}</h3>
      <ul className="flex max-h-44 flex-col overflow-y-auto">
        {entries.data.map((e) => (
          <li key={e.id} className="flex items-center gap-3 text-sm">
            <span dir="ltr" className="tabular-nums">{e.workedOn}</span>
            <strong dir="ltr" className="tabular-nums">{clockText(e.minutes)}</strong>
            {e.editable && (
              <span className="ms-auto flex">
                <RowAction label={t('time.edit', { day: e.workedOn })} icon={PenLine} onClick={() => onEdit(e)} />
                <RowAction label={t('time.remove', { day: e.workedOn })} icon={TrashBin} danger disabled={remove.isPending} onClick={() => drop(e.id)} />
              </span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Saves a new entry, or the change of one of mine. */
function useSaveTime(taskId: string) {
  const log = useLogTime(taskId);
  const change = useChangeTime(taskId);
  const save = ({ entryId, text, day }: Draft) => {
    const input = { minutes: parseDuration(text)!, workedOn: day };
    return entryId ? change.mutateAsync({ entryId, ...input }) : log.mutateAsync(input);
  };
  return { save, error: log.error ?? change.error, busy: log.isPending || change.isPending };
}

/** Logs time in one box (up to a day per entry) and lists my entries; a day up to the policy's back-dating days is accepted. */
export function TimeDialog({ taskId, onClose }: { taskId: string; onClose: () => void }) {
  const { t } = useTranslation('tasks');
  const { t: tc } = useTranslation();
  const today = riyadhToday();
  const run = useSaveTime(taskId);
  const [draft, setDraft] = useState<Draft>({ text: '', day: today });
  const minutes = parseDuration(draft.text);
  const valid = !!minutes && minutes <= DAY_MINUTES && !!draft.day && draft.day <= today;
  const submit = async () => {
    try {
      await run.save(draft);
      toast.success(t('time.done'));
      onClose();
    } catch {
      /* shown in the dialog */
    }
  };
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()} title={t('time.title')} description={t('time.description')}>
      <div className="flex flex-col gap-4">
        {run.error && <Alert>{errorMessage(tc, run.error)}</Alert>}
        <TimeBox value={draft.text} onChange={(text) => setDraft((d) => ({ ...d, text }))} />
        <FormField label={`${t('time.day')} *`}>{(p) => <DateInput {...p} max={today} value={draft.day} onChange={(e) => setDraft((d) => ({ ...d, day: e.target.value }))} />}</FormField>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>{tc('actions.cancel')}</Button>
          <Button disabled={run.busy || !valid} onClick={() => void submit()}>{t('time.confirm')}</Button>
        </div>
        <MyEntries taskId={taskId} onEdit={(e) => setDraft({ entryId: e.id, day: e.workedOn, text: clockText(e.minutes) })} />
      </div>
    </Dialog>
  );
}
