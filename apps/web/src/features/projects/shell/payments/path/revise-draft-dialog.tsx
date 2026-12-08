import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { useSubmitGuard } from '@/shared/lib/use-submit-guard';
import { Alert, Button, Dialog, DialogFooter, FormField, Textarea } from '@/shared/ui';
import { usePathCall } from '../../../api';

/** «Ask for a change» to the issued draft: the reason is required; the issue, the manager's approval and the attaching of the draft are taken back. */
export function ReviseDraftDialog({ projectId, paymentId, onClose }: { projectId: string; paymentId: string; onClose: () => void }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const call = usePathCall(projectId, paymentId);
  const [reason, setReason] = useState('');
  const guard = useSubmitGuard({ reason: reason.trim() === '' ? tc('validation.required') : undefined });
  const send = async () => {
    try {
      await call.mutateAsync({ kind: 'revise', body: { reason: reason.trim() } });
      toast.success(t('payments.path.revised'));
      onClose();
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={t('payments.path.reviseTitle')}>
      <div className="grid gap-4">
        <Alert tone="warning">{t('payments.path.reviseWarn')}</Alert>
        <FormField label={`${t('payments.path.reviseField')} *`} error={guard.error('reason')}>{(p) => <Textarea {...p} rows={3} maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} />}</FormField>
      </div>
      <DialogFooter>
        <Button variant="secondary" onClick={onClose}>{tc('actions.cancel')}</Button>
        <Button disabled={call.isPending} onClick={guard.run(send)}>{t('payments.path.reviseSend')}</Button>
      </DialogFooter>
    </Dialog>
  );
}
