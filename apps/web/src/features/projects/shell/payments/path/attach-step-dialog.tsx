import type { FileDto } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { useSubmitGuard } from '@/shared/lib/use-submit-guard';
import { useMaxUploadBytes } from '@/shared/lib/use-max-upload';
import { useUploader } from '@/shared/lib/use-uploader';
import { Alert, Button, Dialog, DialogFooter, FileDropzone } from '@/shared/ui';
import { usePathCall } from '../../../api';

/** The window of an attaching step: one file (`FileDropzone`), saved with «Save and complete the step». */
export function AttachStepDialog({ projectId, paymentId, step, name, onClose }: { projectId: string; paymentId: string; step: string; name: string; onClose: () => void }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const call = usePathCall(projectId, paymentId);
  const max = useMaxUploadBytes();
  const [files, setFiles] = useState<FileDto[]>([]);
  const uploader = useUploader({ files, max: 1, onChange: (next) => setFiles(next.slice(-1)) });
  const guard = useSubmitGuard({ file: files[0] ? undefined : t('payments.path.attachFirst') });
  const save = async () => {
    const file = files[0];
    if (!file) return;
    try {
      await call.mutateAsync({ kind: 'complete', step, body: { fileId: file.id } });
      toast.success(t('payments.path.stepDone'));
      onClose();
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={name} description={t('payments.path.attachNote')}>
      <div className="grid gap-2">
        <FileDropzone maxBytes={max} busy={uploader.busy || call.isPending} onFiles={(f) => void uploader.pick(f)} label={t('payments.path.attachDrop')} />
        {files[0] && <p className="text-sm text-muted">{files[0].originalName}</p>}
        {uploader.error && <Alert tone="danger">{uploader.error}</Alert>}
        {guard.error('file') && <p role="alert" className="text-xs text-danger-text">{guard.error('file')}</p>}
      </div>
      <DialogFooter>
        <Button variant="secondary" onClick={onClose}>{tc('actions.cancel')}</Button>
        <Button disabled={call.isPending || uploader.busy} onClick={guard.run(save)}>{t('payments.path.attachSave')}</Button>
      </DialogFooter>
    </Dialog>
  );
}
