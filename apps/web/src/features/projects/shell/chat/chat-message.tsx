import type { ChatMessageDto } from '@arweqah-platform/shared';
import { Eye, EyeOff, PenLine, Reply, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { Badge, Button, CommentPost, FileChip, MentionedText, Textarea } from '@/shared/ui';
import { chatFileBase, editCall, removeCall, shareCall, useChatCall } from '../../chat-api';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';

interface Props {
  projectId: string;
  threadRef: string;
  message: ChatMessageDto;
  /** An answer inside a thread has a smaller picture and sits under its first message. */
  nested?: boolean;
  onReply: (m: ChatMessageDto) => void;
}

function EditBox({ projectId, threadRef, message, done }: Pick<Props, 'projectId' | 'threadRef' | 'message'> & { done: () => void }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const call = useChatCall(projectId);
  const [text, setText] = useState(message.body);
  const save = async () => {
    try {
      await call.mutateAsync(editCall(threadRef, message.id, text.trim()));
      done();
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  return (
    <div className="grid gap-2">
      <Textarea aria-label={t('chat.editLabel')} rows={2} maxLength={4000} value={text} onChange={(e) => setText(e.target.value)} />
      <div className="flex gap-2"><Button size="sm" disabled={!text.trim() || call.isPending} onClick={save}>{tc('actions.save')}</Button><Button size="sm" variant="secondary" onClick={done}>{tc('actions.cancel')}</Button></div>
    </div>
  );
}

/** Reply, edit, delete and the «visible to the client» mark of a message, each by its team key. */
function Actions({ projectId, threadRef, message, onReply, onEdit }: Omit<Props, 'nested'> & { onEdit: () => void }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const { can } = useProjectKeys(projectId);
  const call = useChatCall(projectId);
  const run = async (args: Parameters<typeof call.mutateAsync>[0]) => {
    try {
      await call.mutateAsync(args);
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  const button = 'inline-flex items-center gap-1 rounded-lg px-1.5 py-1 text-xs text-link hover:bg-petrol-50';
  return (
    <div className="mt-1 flex flex-wrap items-center gap-1 ps-1">
      {can(PROJECT_KEYS.chatReply) && <button type="button" className={button} onClick={() => onReply(message)}><Reply className="size-3.5 rtl:-scale-x-100" aria-hidden />{t('chat.reply')}</button>}
      {message.mine && can(PROJECT_KEYS.chatWrite) && <button type="button" className={button} onClick={onEdit}><PenLine className="size-3.5" aria-hidden />{tc('actions.edit')}</button>}
      {can(message.mine ? PROJECT_KEYS.chatDeleteOwn : PROJECT_KEYS.chatDeleteAny) && <button type="button" className={`${button} text-danger-text`} onClick={() => void run(removeCall(threadRef, message.id))}><Trash2 className="size-3.5" aria-hidden />{tc('actions.delete')}</button>}
      {can(PROJECT_KEYS.chatShare) && <button type="button" aria-pressed={message.sharedWithOwner} className={button} onClick={() => void run(shareCall(threadRef, message.id, !message.sharedWithOwner))}>{message.sharedWithOwner ? <EyeOff className="size-3.5" aria-hidden /> : <Eye className="size-3.5" aria-hidden />}{t(message.sharedWithOwner ? 'chat.unshare' : 'chat.share')}</button>}
    </div>
  );
}

/** What is inside the bubble: the editing box, the text (with its mentions) or «files only», and the files. */
function Content({ projectId, threadRef, message, editing, done }: Pick<Props, 'projectId' | 'threadRef' | 'message'> & { editing: boolean; done: () => void }) {
  const { t } = useTranslation('projects');
  const base = chatFileBase(projectId, threadRef, message.id);
  if (editing) return <EditBox projectId={projectId} threadRef={threadRef} message={message} done={done} />;
  return (
    <>
      {message.body ? <MentionedText body={message.body} people={message.people} /> : <p className="text-sm text-muted">{t('chat.filesOnly')}</p>}
      {message.files.length > 0 && <div className="mt-2 flex flex-wrap gap-2">{message.files.map((f) => <FileChip labelled key={f.id} file={{ name: f.name, contentType: f.contentType ?? '', previewPath: `${base}/${f.id}/preview`, downloadUrl: `/api${base}/${f.id}/content` }} />)}</div>}
    </>
  );
}

/** The writer: a person of the team by the language of the screen, or the person of the owner party by name. */
function authorName(message: ChatMessageDto, language: string): string {
  if (message.side === 'owner') return message.ownerName ?? '—';
  return (language === 'ar' ? message.author?.nameAr : message.author?.nameEn) ?? '—';
}

/** One message laid out like a post: the author, the time, the text, its files and its actions; a deleted one keeps its place as a grey line. */
export function ChatMessage({ projectId, threadRef, message, nested, onReply }: Props) {
  const { t, i18n } = useTranslation('projects');
  const [editing, setEditing] = useState(false);
  const owner = message.side === 'owner';
  const name = authorName(message, i18n.language);
  return (
    <CommentPost
      id={`chat-${message.id}`}
      name={name}
      nested={nested}
      at={message.createdAt}
      edited={message.edited && t('chat.edited')}
      deletedText={message.deleted && t('chat.deleted')}
      meta={owner ? <Badge tone="warning">{t('chat.fromOwner')}</Badge> : message.sharedWithOwner && <Badge tone="info">{t('chat.visibleToClient')}</Badge>}
      footer={message.deleted ? null : <Actions projectId={projectId} threadRef={threadRef} message={message} onReply={onReply} onEdit={() => setEditing(true)} />}
    >
      <Content projectId={projectId} threadRef={threadRef} message={message} editing={editing} done={() => setEditing(false)} />
    </CommentPost>
  );
}
