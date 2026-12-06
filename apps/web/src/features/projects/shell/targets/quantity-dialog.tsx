import type { TargetWorkDto } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { useLiveError } from '@/shared/lib/live-validation';
import { Button, Dialog, DialogFooter, FormField, Input } from '@/shared/ui';
import { useSetQuantity } from '../../targets-api';

/** «Update the quantity» of a direct work: the new achieved value and a note; it shows in the target at once and joins the work's update log. */
export function QuantityDialog({ projectId, work, onClose }: { projectId: string; work: TargetWorkDto; onClose: () => void }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const save = useSetQuantity(projectId);
  const [value, setValue] = useState('');
  const [note, setNote] = useState('');
  const next = Number(value);
  const problem = (): string | undefined => (value === '' || !Number.isInteger(next) ? t('targets.quantity.invalid') : next === work.achieved ? t('targets.quantity.unchanged') : undefined);
  const live = useLiveError(value, problem);
  const submit = async () => {
    try {
      await save.mutateAsync({ id: work.id, achieved: next, note: note.trim() });
      toast.success(t('targets.quantity.done', { from: work.achieved, to: next }));
      onClose();
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={t('targets.quantity.title')} description={t('targets.quantity.now', { n: work.achieved, planned: work.planned })}>
      <div className="grid gap-4">
        <FormField label={`${t('targets.quantity.newValue')} *`} hint={t('targets.quantity.hint')} error={live.error}>{(p) => <Input {...p} dir="ltr" inputMode="numeric" onBlur={live.onBlur} value={value} onChange={(e) => setValue(e.target.value.replace(/\D/g, ''))} />}</FormField>
        <FormField label={t('targets.quantity.note')}>{(p) => <Input {...p} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />}</FormField>
      </div>
      <DialogFooter>
        <Button variant="secondary" onClick={onClose}>{tc('actions.cancel')}</Button>
        <Button disabled={problem() !== undefined || save.isPending} onClick={submit}>{tc('actions.save')}</Button>
      </DialogFooter>
    </Dialog>
  );
}
