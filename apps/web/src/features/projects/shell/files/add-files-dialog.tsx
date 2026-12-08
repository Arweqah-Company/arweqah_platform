import type { ProjectDocumentDto } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { useMaxUploadBytes } from '@/shared/lib/use-max-upload';
import { useSubmitGuard } from '@/shared/lib/use-submit-guard';
import { Button, Dialog, DialogFooter, FileDropzone, FormField, Input } from '@/shared/ui';
import { useAddFiles } from '../../api';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';

const ACCEPT = '.pdf,.png,.jpg,.jpeg,.docx,.xlsx,.pptx,.csv';
const HTTPS = /^https:\/\/\S+$/i;

/** «Add a file or a link» under one document type: a `FileDropzone` and / or an https link (LTR); one of them is needed. */
export function AddFilesDialog({ projectId, document, onClose }: { projectId: string; document: ProjectDocumentDto; onClose: () => void }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const { can } = useProjectKeys(projectId);
  const add = useAddFiles(projectId);
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState('');
  const maxBytes = useMaxUploadBytes();
  const urlBad = url.trim() !== '' && !HTTPS.test(url.trim());
  const empty = !file && url.trim() === '';
  const canUpload = can(PROJECT_KEYS.filesUpload);
  const missing = empty ? t('files.chooseOne') : undefined;
  const guard = useSubmitGuard({ file: canUpload ? missing : undefined, url: urlBad ? t('files.linkInvalid') : canUpload ? undefined : missing });
  const submit = guard.run(async () => {
    try {
      const count = await add.mutateAsync({ code: document.code, file, url });
      toast.success(t('files.added', { count, name: document.name }));
      onClose();
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={t('files.addTitle', { name: document.name })}>
      <div className="grid gap-4">
        {canUpload && (
          <FormField label={t('files.fileLabel')} error={guard.error('file')} hint={file ? file.name : undefined}>
            {() => <FileDropzone label={t('files.fileLabel')} accept={ACCEPT} maxBytes={maxBytes} busy={add.isPending} onFiles={(files) => setFile(files[0] ?? null)} />}
          </FormField>
        )}
        {can(PROJECT_KEYS.filesAddLink) && (
          <FormField label={t('files.orLink')} error={guard.error('url')}>{(p) => <Input {...p} dir="ltr" placeholder="https://" value={url} onChange={(e) => setUrl(e.target.value)} />}</FormField>
        )}
      </div>
      <DialogFooter>
        <Button variant="secondary" onClick={onClose}>{tc('actions.cancel')}</Button>
        <Button disabled={add.isPending} onClick={submit}>{t('files.addAction')}</Button>
      </DialogFooter>
    </Dialog>
  );
}
