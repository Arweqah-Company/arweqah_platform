import type { TargetWorkDto } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { useSubmitGuard } from '@/shared/lib/use-submit-guard';
import { Dialog, FormField, Input } from '@/shared/ui';
import { useSetQuantity } from '../../targets-api';
import { NoteFooter } from './note-footer';

/** «Update the quantity» of a direct work: the new achieved value and a note; it shows in the target at once and joins the work's update log. */
export function QuantityDialog({ projectId, work, onClose }: { projectId: string; work: TargetWorkDto; onClose: () => void }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const save = useSetQuantity(projectId);
  const [value, setValue] = useState('');
  const [note, setNote] = useState('');
  const next = Number(value);
  const problem = (): string | undefined => (value === '' || !Number.isInteger(next) ? t('targets.quantity.invalid') : next === work.achieved ? t('targets.quantity.unchanged') : undefined);
  const guard = useSubmitGuard({ value: problem() });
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
        <FormField label={`${t('targets.quantity.newValue')} *`} hint={t('targets.quantity.hint')} error={guard.error('value')}>{(p) => <Input {...p} dir="ltr" inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value.replace(/\D/g, ''))} />}</FormField>
      </div>
      <NoteFooter label={t('targets.quantity.note')} note={note} onNote={setNote} onClose={onClose} pending={save.isPending} onSave={guard.run(submit)} />
    </Dialog>
  );
}
