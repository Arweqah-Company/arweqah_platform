import type { ProjectStageItemDto } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { Alert, Button, Dialog, DialogFooter, FormField, Textarea } from '@/shared/ui';
import { useSkipItem } from '../../api';

/** «Skip: <item>»: a warning and an optional reason. */
export function SkipDialog({ projectId, item, onClose }: { projectId: string; item: ProjectStageItemDto; onClose: () => void }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const skip = useSkipItem(projectId);
  const [reason, setReason] = useState('');
  const submit = async () => {
    try {
      await skip.mutateAsync({ itemId: item.id, skip: true, reason: reason.trim() || null });
      toast.success(t('stages.skipped'));
      onClose();
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={t('stages.skipTitle', { name: item.name })}>
      <div className="grid gap-4">
        <Alert tone="warning">{t('stages.skipWarning')}</Alert>
        <FormField label={t('stages.skipReason')}>{(p) => <Textarea {...p} maxLength={300} placeholder={t('stages.skipPlaceholder')} value={reason} onChange={(e) => setReason(e.target.value)} />}</FormField>
      </div>
      <DialogFooter>
        <Button variant="secondary" onClick={onClose}>{tc('actions.cancel')}</Button>
        <Button disabled={skip.isPending} onClick={submit}>{t('stages.skipAction')}</Button>
      </DialogFooter>
    </Dialog>
  );
}
