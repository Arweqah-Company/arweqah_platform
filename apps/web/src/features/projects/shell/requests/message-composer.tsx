import type { FileDto, ProjectRequestMessageDto } from '@arweqah-platform/shared';
import { Send, X } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { Button, FileAttachments, Switch, Textarea } from '@/shared/ui';
import { useMessageCall } from '../../api';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';
import { personName } from './request-model';

/** The text, the files and the send of the box, with the reply it answers. */
function useComposer(projectId: string, requestId: string, replyTo: ProjectRequestMessageDto | null, done: () => void) {
  const { t: tc } = useTranslation();
  const call = useMessageCall(projectId, requestId);
  const [text, setText] = useState('');
  const [files, setFiles] = useState<FileDto[]>([]);
  const [uploading, setUploading] = useState(false);
  const [onBehalf, setOnBehalf] = useState(false);
  const send = async () => {
    try {
      await call.mutateAsync({ body: { body: text.trim(), parentId: replyTo?.id ?? null, fileIds: files.map((f) => f.id), onBehalf } });
      setText('');
      setOnBehalf(false);
      setFiles([]);
      done();
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  return { onBehalf, setOnBehalf, text, setText, files, setFiles, setUploading, send, busy: call.isPending || uploading, empty: !text.trim() && files.length === 0 };
}

/** The message a reply answers, with a button to drop the reply. */
function ReplyChip({ replyTo, onCancel }: { replyTo: ProjectRequestMessageDto; onCancel: () => void }) {
  const { t, i18n } = useTranslation('projects');
  return <p className="flex items-center justify-between gap-2 rounded-xl bg-petrol-50 px-3 py-1.5 text-xs"><span>{t('requests.chat.replyingTo', { who: personName(replyTo.author, i18n.language), text: replyTo.body.slice(0, 60) })}</span><button type="button" aria-label={t('requests.chat.cancelReply')} onClick={onCancel}><X className="size-4" aria-hidden /></button></p>;
}

/** The box that writes a message (or a reply, with the message it answers shown above): text, a paperclip for files (needs the attach key) and send. */
export function MessageComposer({ projectId, requestId, replyTo, onCancelReply }: { projectId: string; requestId: string; replyTo: ProjectRequestMessageDto | null; onCancelReply: () => void }) {
  const { t } = useTranslation('projects');
  const { can } = useProjectKeys(projectId);
  const c = useComposer(projectId, requestId, replyTo, onCancelReply);
  const allowed = can(replyTo ? PROJECT_KEYS.chatReply : PROJECT_KEYS.chatWrite);
  if (!can(PROJECT_KEYS.chatWrite) && !can(PROJECT_KEYS.chatReply)) return null;
  return (
    <div className="grid gap-2">
      {replyTo && <ReplyChip replyTo={replyTo} onCancel={onCancelReply} />}
      <Textarea aria-label={t('requests.chat.composerLabel')} rows={2} maxLength={4000} placeholder={t('requests.chat.placeholder')} value={c.text} disabled={!allowed} onChange={(e) => c.setText(e.target.value)} />
      {can(PROJECT_KEYS.reqRecordOwnerReply) && <label className="flex items-center justify-between gap-3 text-sm">{t('requests.chat.onBehalf')}<Switch label={t('requests.chat.onBehalf')} checked={c.onBehalf} onChange={c.setOnBehalf} /></label>}
      <div className="flex flex-wrap items-start justify-between gap-2">
        {can(PROJECT_KEYS.chatAttach) ? <FileAttachments files={c.files} onChange={c.setFiles} max={5} icon label={t('requests.chat.attach')} onBusyChange={c.setUploading} /> : <span />}
        <Button size="sm" disabled={!allowed || c.busy || c.empty} onClick={c.send}><Send className="size-4 rtl:-scale-x-100" aria-hidden />{t('requests.chat.send')}</Button>
      </div>
    </div>
  );
}
