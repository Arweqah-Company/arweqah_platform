import { REQUEST_REPLY_CHANNELS, type ProjectRequestDto, type RequestReplyChannel } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { useSubmitGuard } from '@/shared/lib/use-submit-guard';
import { Alert, Button, Dialog, DialogFooter, FormField, Select, Textarea } from '@/shared/ui';
import { useRequestCall } from '../../api';

/** Records the owner party's answer for it (accepted or changes asked) with how it reached the team; a rejection needs its reason. The owner party is told by e-mail and the log says who recorded it. */
export function RecordReplyDialog({ projectId, request, decision, onClose }: { projectId: string; request: ProjectRequestDto; decision: 'accept' | 'reject'; onClose: () => void }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const call = useRequestCall(projectId);
  const [via, setVia] = useState<RequestReplyChannel>('phone');
  const [note, setNote] = useState('');
  const guard = useSubmitGuard({ note: decision === 'accept' || note.trim().length >= 3 ? undefined : note.trim() === '' ? tc('validation.required') : tc('validation.minLength', { min: 3 }) });
  const send = async () => {
    try {
      await call.mutateAsync({ id: request.id, path: '/respond', method: 'post', body: { decision, via, note: note.trim() } });
      onClose();
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={t(decision === 'accept' ? 'requests.recordAccept' : 'requests.recordReject')}>
      <div className="grid gap-4">
        <Alert tone="info">{t('requests.recordHint')}</Alert>
        <FormField label={`${t('requests.via')} *`}>{(p) => <Select {...p} value={via} onChange={(e) => setVia(e.target.value as RequestReplyChannel)}>{REQUEST_REPLY_CHANNELS.map((c) => <option key={c} value={c}>{t(`requests.viaOf.${c}`)}</option>)}</Select>}</FormField>
        <FormField label={decision === 'reject' ? `${t('requests.rejectReason')} *` : t('requests.recordNote')} error={guard.error('note')}>{(p) => <Textarea {...p} rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />}</FormField>
      </div>
      <DialogFooter>
        <Button variant="secondary" onClick={onClose}>{tc('actions.cancel')}</Button>
        <Button disabled={call.isPending} onClick={guard.run(send)}>{t(decision === 'accept' ? 'requests.recordAccept' : 'requests.recordReject')}</Button>
      </DialogFooter>
    </Dialog>
  );
}
