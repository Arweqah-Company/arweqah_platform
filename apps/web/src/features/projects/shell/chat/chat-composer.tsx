import { MAX_CHAT_TEXT, type ChatMessageDto, type FileDto } from '@arweqah-platform/shared';
import { Send, X } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { encodeMentions, type Mentioned } from '@/shared/lib/mention-text';
import { errorMessage } from '@/shared/lib/error-message';
import { Button, FileAttachments, MentionTextarea } from '@/shared/ui';
import { sendCall, useChatCall, useChatPeople } from '../../chat-api';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';

/** The text, the people picked with `@`, the files, the «visible to the client» mark and the send of the box. */
function useComposer(projectId: string, threadRef: string, replyTo: ChatMessageDto | null, done: () => void) {
  const { t: tc } = useTranslation();
  const call = useChatCall(projectId);
  const [text, setText] = useState('');
  const [picked, setPicked] = useState<Mentioned[]>([]);
  const [files, setFiles] = useState<FileDto[]>([]);
  const [visible, setVisible] = useState(false);
  const [uploading, setUploading] = useState(false);
  const send = async () => {
    try {
      await call.mutateAsync(sendCall(threadRef, { body: encodeMentions(text.trim(), picked), parentId: replyTo?.id ?? null, fileIds: files.map((f) => f.id), sharedWithOwner: visible }));
      setText('');
      setPicked([]);
      setFiles([]);
      setVisible(false);
      done();
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  const pick = (p: Mentioned) => setPicked((all) => (all.some((x) => x.id === p.id) ? all : [...all, p]));
  return { text, setText, pick, files, setFiles, visible, setVisible, setUploading, send, busy: call.isPending || uploading, empty: !text.trim() && files.length === 0 };
}

function ReplyChip({ replyTo, onCancel }: { replyTo: ChatMessageDto; onCancel: () => void }) {
  const { t, i18n } = useTranslation('projects');
  const who = (i18n.language === 'ar' ? replyTo.author?.nameAr : replyTo.author?.nameEn) ?? '—';
  return <p className="flex items-center justify-between gap-2 rounded-xl bg-petrol-50 px-3 py-1.5 text-xs"><span>{t('chat.replyingTo', { who, text: replyTo.body.slice(0, 60) })}</span><button type="button" aria-label={t('chat.cancelReply')} onClick={onCancel}><X className="size-4" aria-hidden /></button></p>;
}

/** The box that writes a message (or a reply): text with `@` mentions, files, the «visible to the client» box (closed unless ticked, and only for who holds the share key) and send. */
export function ChatComposer({ projectId, threadRef, replyTo, onCancelReply }: { projectId: string; threadRef: string; replyTo: ChatMessageDto | null; onCancelReply: () => void }) {
  const { t } = useTranslation('projects');
  const { can } = useProjectKeys(projectId);
  const c = useComposer(projectId, threadRef, replyTo, onCancelReply);
  const allowed = can(replyTo ? PROJECT_KEYS.chatReply : PROJECT_KEYS.chatWrite);
  if (!can(PROJECT_KEYS.chatWrite) && !can(PROJECT_KEYS.chatReply)) return null;
  return (
    <div className="grid gap-2 border-t border-neutral-200 pt-3" data-tour="project-chat-composer">
      {replyTo && <ReplyChip replyTo={replyTo} onCancel={onCancelReply} />}
      <MentionTextarea usePeople={useChatPeople} scopeId={projectId} listLabel={t('chat.mentionList')} label={t('chat.composerLabel')} mayMention={can(PROJECT_KEYS.chatMention)} maxLength={MAX_CHAT_TEXT} rows={2} value={c.text} onChange={c.setText} onPick={c.pick} onSubmit={() => void c.send()} />
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-3">
          {can(PROJECT_KEYS.chatAttach) && <FileAttachments files={c.files} onChange={c.setFiles} max={5} icon label={t('chat.attach')} onBusyChange={c.setUploading} />}
          {can(PROJECT_KEYS.chatShare) && <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-5 accent-petrol-800" checked={c.visible} onChange={(e) => c.setVisible(e.target.checked)} />{t('chat.visibleBox')}</label>}
        </div>
        <Button size="sm" disabled={!allowed || c.busy || c.empty} onClick={c.send}><Send className="size-4 rtl:-scale-x-100" aria-hidden />{t('chat.send')}</Button>
      </div>
    </div>
  );
}

