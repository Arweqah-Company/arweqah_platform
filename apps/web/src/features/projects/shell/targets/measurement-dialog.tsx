import type { TargetDetailDto } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { useSubmitGuard } from '@/shared/lib/use-submit-guard';
import { Button, DateInput, Dialog, DialogFooter, FormField, Input } from '@/shared/ui';
import { useAddMeasurement } from '../../targets-api';

/** «Record a measurement» of a manually measured target: the date and the value; the latest by date is the achieved value. */
export function MeasurementDialog({ projectId, target, onClose }: { projectId: string; target: TargetDetailDto; onClose: () => void }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const save = useAddMeasurement(projectId);
  const [date, setDate] = useState('');
  const [value, setValue] = useState('');
  const [note, setNote] = useState('');
  const guard = useSubmitGuard({
    date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? undefined : tc('validation.date'),
    value: value === '' ? tc('validation.integer') : undefined,
  });
  const submit = async () => {
    try {
      await save.mutateAsync({ targetId: target.id, measuredOn: date, value: Number(value), note: note.trim() });
      toast.success(t('targets.measure.done'));
      onClose();
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={t('targets.measure.title')} description={t('targets.measure.hint', { n: target.achieved, target: target.targetValue })}>
      <div className="grid gap-4">
        <FormField label={`${t('targets.measure.date')} *`} error={guard.error('date')}>{(p) => <DateInput {...p} value={date} onChange={(e) => setDate(e.target.value)} />}</FormField>
        <FormField label={`${t('targets.measure.value')} *`} error={guard.error('value')}>{(p) => <Input {...p} dir="ltr" inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value.replace(/\D/g, ''))} />}</FormField>
        <FormField label={t('targets.measure.note')}>{(p) => <Input {...p} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />}</FormField>
      </div>
      <DialogFooter>
        <Button variant="secondary" onClick={onClose}>{tc('actions.cancel')}</Button>
        <Button disabled={save.isPending} onClick={guard.run(submit)}>{tc('actions.save')}</Button>
      </DialogFooter>
    </Dialog>
  );
}
