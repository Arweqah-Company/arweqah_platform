import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { useSubmitGuard } from '@/shared/lib/use-submit-guard';
import { Button, DateInput, Dialog, DialogFooter, FormField, Input, Textarea } from '@/shared/ui';
import { dueIso, splitDue, validTime } from './request-model';

interface Props {
  title: string;
  /** What the person sends: the reason (and the new due moment for the due dialog). */
  onSend: (value: { reason: string; dueAt?: string }) => Promise<void>;
  onClose: () => void;
  /** The reason must have at least this many characters. */
  minReason: number;
  reasonLabel: string;
  /** The current due moment: when given, the dialog also asks for the new one. */
  due?: string;
  confirmLabel: string;
}

/** A small window that asks for a reason (a rejection, a new due date, a cancellation) and, for the due date, the new day and time. */
export function RequestPromptDialog({ title, onSend, onClose, minReason, reasonLabel, due, confirmLabel }: Props) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const [reason, setReason] = useState('');
  const [when, setWhen] = useState(due ? splitDue(due) : { date: '', time: '17:30' });
  const [busy, setBusy] = useState(false);
  const guard = useSubmitGuard({
    reason: reason.trim().length >= minReason ? undefined : reason.trim() === '' ? tc('validation.required') : tc('validation.minLength', { min: minReason }),
    date: !due || /^\d{4}-\d{2}-\d{2}$/.test(when.date) ? undefined : tc('validation.date'),
    time: !due || validTime(when.time) ? undefined : t('requests.dueTimeInvalid'),
  });
  const send = async () => {
    setBusy(true);
    try {
      await onSend({ reason: reason.trim(), dueAt: due ? dueIso(when.date, when.time) : undefined });
      onClose();
    } catch (error) {
      toast.error(errorMessage(tc, error));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={title}>
      <div className="grid gap-4">
        {due && (
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label={`${t('requests.dueDate')} *`} error={guard.error('date')}>{(p) => <DateInput {...p} value={when.date} onChange={(e) => setWhen({ ...when, date: e.target.value })} />}</FormField>
            <FormField label={`${t('requests.dueTime')} *`} error={guard.error('time')}>{(p) => <Input {...p} dir="ltr" inputMode="numeric" maxLength={5} value={when.time} onChange={(e) => setWhen({ ...when, time: e.target.value })} />}</FormField>
          </div>
        )}
        <FormField label={minReason > 0 ? `${reasonLabel} *` : reasonLabel} error={guard.error('reason')}>{(p) => <Textarea {...p} rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />}</FormField>
      </div>
      <DialogFooter>
        <Button variant="secondary" onClick={onClose}>{tc('actions.cancel')}</Button>
        <Button disabled={busy} onClick={guard.run(send)}>{confirmLabel}</Button>
      </DialogFooter>
    </Dialog>
  );
}
