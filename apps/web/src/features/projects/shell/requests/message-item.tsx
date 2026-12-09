import type { ProjectRequestMessageDto } from '@arweqah-platform/shared';
import { Heart, PenLine, Reply, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { cn } from '@/shared/lib/cn';
import { errorMessage } from '@/shared/lib/error-message';
import { formatDate, formatDateTime } from '@/shared/lib/format-date';
import { Avatar, Badge, Button, FileChip, Textarea } from '@/shared/ui';
import { useMessageCall } from '../../api';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';
import { relativeAge } from './message-threads';
import { personName } from './request-model';

interface Props {
  projectId: string;
  requestId: string;
  message: ProjectRequestMessageDto;
  reply?: boolean;
  onReply: (m: ProjectRequestMessageDto) => void;
}

/** «5 minutes ago» in words; a week or older shows the date. The full moment is the tooltip. */
function Age({ at }: { at: string }) {
  const { t } = useTranslation('projects');
  const age = relativeAge(at);
  return <span className="text-xs text-muted" title={formatDateTime(at, true)}>{age.unit === 'date' ? formatDate(at) : t(`requests.chat.age.${age.unit}`, { n: age.n })}</span>;
}

/** The text of a message, or its editing box. */
function Body({ projectId, requestId, message, editing, done }: Pick<Props, 'projectId' | 'requestId' | 'message'> & { editing: boolean; done: () => void }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const call = useMessageCall(projectId, requestId);
  const [text, setText] = useState(message.body);
  const save = async () => {
    try {
      await call.mutateAsync({ id: message.id, method: 'put', body: { body: text } });
      done();
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  if (!editing) return <p className="whitespace-pre-line text-sm">{message.body || <span className="text-muted">{t('requests.chat.filesOnly')}</span>}</p>;
  return (
    <div className="grid gap-2">
      <Textarea aria-label={t('requests.chat.editLabel')} rows={2} maxLength={4000} value={text} onChange={(e) => setText(e.target.value)} />
      <div className="flex gap-2"><Button size="sm" disabled={!text.trim() || call.isPending} onClick={save}>{tc('actions.save')}</Button><Button size="sm" variant="secondary" onClick={done}>{tc('actions.cancel')}</Button></div>
    </div>
  );
}

/** The like, reply, edit and delete of a message, each by its team key. */
function Actions({ projectId, requestId, message, onReply, onEdit }: Omit<Props, 'reply'> & { onEdit: () => void }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const { can } = useProjectKeys(projectId);
  const call = useMessageCall(projectId, requestId);
  const run = async (args: Parameters<typeof call.mutateAsync>[0]) => {
    try {
      await call.mutateAsync(args);
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  const canDelete = can(message.mine ? PROJECT_KEYS.chatDeleteOwn : PROJECT_KEYS.chatDeleteAny);
  const button = 'inline-flex items-center gap-1 rounded-lg px-1.5 py-1 text-xs text-link hover:bg-petrol-50';
  return (
    <div className="flex flex-wrap items-center gap-1">
      <Age at={message.createdAt} />
      {can(PROJECT_KEYS.chatWrite) && <button type="button" aria-pressed={message.liked} className={cn(button, message.liked && 'font-bold')} onClick={() => void run({ id: message.id, path: '/like', method: 'put', body: { liked: !message.liked } })}><Heart className="size-3.5" aria-hidden />{t(message.liked ? 'requests.chat.liked' : 'requests.chat.like')}{message.likes > 0 && <span dir="ltr"> · {message.likes}</span>}</button>}
      {can(PROJECT_KEYS.chatReply) && <button type="button" className={button} onClick={() => onReply(message)}><Reply className="size-3.5 rtl:-scale-x-100" aria-hidden />{t('requests.chat.reply')}</button>}
      {message.mine && can(PROJECT_KEYS.chatWrite) && <button type="button" className={button} onClick={onEdit}><PenLine className="size-3.5" aria-hidden />{tc('actions.edit')}</button>}
      {canDelete && <button type="button" className={cn(button, 'text-danger-text')} onClick={() => void run({ id: message.id, method: 'delete' })}><Trash2 className="size-3.5" aria-hidden />{tc('actions.delete')}</button>}
    </div>
  );
}

/** The author, the side and the «edited» mark above a message. */
function Header({ message }: { message: ProjectRequestMessageDto }) {
  const { t, i18n } = useTranslation('projects');
  return <div className="flex flex-wrap items-center gap-2 text-sm"><b>{personName(message.author, i18n.language) || (message.recordedBy ? t('requests.holder.owner') : '—')}</b><Badge tone={message.side === 'owner' ? 'warning' : 'info'}>{t(`requests.holder.${message.side}`)}</Badge>{message.recordedBy && <span className="text-xs text-muted">· {t('requests.chat.recordedBy', { name: personName(message.recordedBy, i18n.language) })}</span>}{message.edited && <span className="text-xs text-muted">· {t('requests.chat.edited')}</span>}</div>;
}

function Files({ base, files }: { base: string; files: ProjectRequestMessageDto['files'] }) {
  if (files.length === 0) return null;
  return <div className="flex flex-wrap gap-2">{files.map((f) => <FileChip labelled key={f.id} file={{ name: f.name, contentType: f.contentType ?? '', previewPath: `${base}/${f.id}/preview`, downloadUrl: `/api${base}/${f.id}/content` }} />)}</div>;
}

/** One message: the author and the side, the text, its files and its actions; a deleted one is a grey line. */
export function MessageItem({ projectId, requestId, message, reply = false, onReply }: Props) {
  const { t, i18n } = useTranslation('projects');
  const [editing, setEditing] = useState(false);
  const indent = reply && 'ms-8';
  if (message.deleted) return <li className={cn('rounded-2xl bg-neutral-50 p-3 text-sm italic text-muted', indent)}>{t('requests.chat.deleted')}</li>;
  return (
    <li className={cn('flex gap-2', indent)}>
      <Avatar name={personName(message.author, i18n.language) || '—'} size="sm" className={message.side === 'owner' ? 'bg-orange-700' : undefined} />
      <div className="flex min-w-0 flex-1 flex-col gap-1 rounded-2xl border border-neutral-200 p-3">
        <Header message={message} />
        <Body projectId={projectId} requestId={requestId} message={message} editing={editing} done={() => setEditing(false)} />
        <Files base={`/projects/${projectId}/requests/${requestId}/messages/${message.id}/files`} files={message.files} />
        <Actions projectId={projectId} requestId={requestId} message={message} onReply={onReply} onEdit={() => setEditing(true)} />
      </div>
    </li>
  );
}
