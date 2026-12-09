import { MAX_UPLOAD_BYTES } from '@arweqah-platform/shared';
import { X } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Button, FileDropzone, Textarea } from '@/shared/ui';
import { PortalError, usePortalAct } from './api';

const MAX_FILES = 5;

/** The box to write in: a text, up to five files (sent together with the message), and the send button; replying to a message is chosen by the list above it. */
export function PortalComposer({ token, requestId, parentId, onSent }: { token: string; requestId: string; parentId: string | null; onSent: () => void }) {
  const { t } = useTranslation('owner-portal');
  const act = usePortalAct(token);
  const [body, setBody] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const send = () => {
    const form = new FormData();
    form.append('body', body.trim());
    if (parentId) form.append('parentId', parentId);
    for (const file of files) form.append('files', file);
    act.mutate({ path: `requests/${requestId}/messages`, body: form }, { onSuccess: () => { setBody(''); setFiles([]); onSent(); } });
  };
  return (
    <div className="mt-4 grid gap-2">
      <Textarea aria-label={t('conversation.write')} placeholder={t('conversation.write')} rows={3} maxLength={2000} value={body} onChange={(e) => setBody(e.target.value)} />
      {files.length > 0 && <ul className="flex flex-wrap gap-2">{files.map((f, i) => <li key={`${f.name}-${i}`} className="inline-flex items-center gap-1 rounded-full bg-neutral-50 ps-3 pe-1 text-xs"><span dir="ltr">{f.name}</span><button type="button" aria-label={t('conversation.removeFile', { name: f.name })} className="rounded-full p-1.5 hover:bg-petrol-50" onClick={() => setFiles(files.filter((_, j) => j !== i))}><X className="size-3.5" aria-hidden /></button></li>)}</ul>}
      {act.error instanceof PortalError && <Alert tone="danger">{act.error.status === 422 ? t('conversation.refused') : t('unavailable')}</Alert>}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          {files.length < MAX_FILES && <FileDropzone icon multiple label={t('conversation.attach')} maxBytes={MAX_UPLOAD_BYTES} busy={act.isPending} onFiles={(picked) => setFiles((now) => [...now, ...picked].slice(0, MAX_FILES))} />}
          <p className="text-xs text-muted">{t('conversation.recorded')}</p>
        </div>
        <Button disabled={act.isPending || (body.trim() === '' && files.length === 0)} onClick={send}>{t('conversation.send')}</Button></div>
    </div>
  );
}
