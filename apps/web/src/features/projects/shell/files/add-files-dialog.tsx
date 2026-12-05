import type { ProjectDocumentDto } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { useMaxUploadBytes } from '@/shared/lib/use-max-upload';
import { Alert, Button, Dialog, DialogFooter, FileDropzone, FormField, Input } from '@/shared/ui';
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
  const submit = async () => {
    try {
      const count = await add.mutateAsync({ code: document.code, file, url });
      toast.success(t('files.added', { count, name: document.name }));
      onClose();
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={t('files.addTitle', { name: document.name })}>
      <div className="grid gap-4">
        {can(PROJECT_KEYS.filesUpload) && (
          <FormField label={t('files.fileLabel')} hint={file ? file.name : undefined}>
            {() => <FileDropzone label={t('files.fileLabel')} accept={ACCEPT} maxBytes={maxBytes} busy={add.isPending} onFiles={(files) => setFile(files[0] ?? null)} />}
          </FormField>
        )}
        {can(PROJECT_KEYS.filesAddLink) && (
          <FormField label={t('files.orLink')} error={urlBad ? t('files.linkInvalid') : undefined}>{(p) => <Input {...p} dir="ltr" placeholder="https://" value={url} onChange={(e) => setUrl(e.target.value)} />}</FormField>
        )}
        {empty && <Alert tone="info">{t('files.chooseOne')}</Alert>}
      </div>
      <DialogFooter>
        <Button variant="secondary" onClick={onClose}>{tc('actions.cancel')}</Button>
        <Button disabled={empty || urlBad || add.isPending} onClick={submit}>{t('files.addAction')}</Button>
      </DialogFooter>
    </Dialog>
  );
}
