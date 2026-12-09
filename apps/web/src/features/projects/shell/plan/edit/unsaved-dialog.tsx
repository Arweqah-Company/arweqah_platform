import { useTranslation } from 'react-i18next';
import { Button, Dialog, DialogFooter } from '@/shared/ui';

/** «There are unsaved changes in the plan. What do you do with them?»: save as a draft and leave, discard and leave, or keep editing. */
export function UnsavedDialog({ open, onClose, onDiscard, onKeep, onSaveDraft, canDraft }: { open: boolean; count: number; onClose: () => void; onDiscard: () => void; onKeep: () => void; onSaveDraft: () => void; canDraft: boolean }) {
  const { t } = useTranslation('projects');
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()} title={t('plan.edit.unsavedTitle')}>
      <p className="text-sm">{t('plan.edit.unsavedBody')}</p>
      <DialogFooter>
        {canDraft && <Button onClick={onSaveDraft}>{t('plan.edit.saveDraftAndLeave')}</Button>}
        <Button variant="danger" onClick={onDiscard}>{t('plan.edit.discard')}</Button>
        <Button variant="secondary" onClick={onKeep}>{t('plan.edit.keepEditing')}</Button>
      </DialogFooter>
    </Dialog>
  );
}
