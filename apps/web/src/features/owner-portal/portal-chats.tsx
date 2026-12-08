import type { PortalChatMessageDto } from '@arweqah-platform/shared';
import { MessageSquare } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { formatDateTime } from '@/shared/lib/format-date';
import { Avatar, Badge, Button, EmptyState, FormField, Textarea } from '@/shared/ui';
import { usePortalAct, usePortalChats } from './api';

/** A box to answer one message: a text only; the team sees it at once with the person's name. */
function ReplyBox({ token, message }: { token: string; message: PortalChatMessageDto }) {
  const { t } = useTranslation('owner-portal');
  const act = usePortalAct(token);
  const [open, setOpen] = useState(false);
  const [body, setBody] = useState('');
  const send = () => act.mutate({ path: `chats/${message.id}/reply`, body: { body } }, { onSuccess: () => { setBody(''); setOpen(false); toast.success(t('chats.sent')); } });
  if (!open) return <Button variant="ghost" size="sm" className="mt-1 self-start" onClick={() => setOpen(true)}>{t('chats.reply')}</Button>;
  return (
    <div className="mt-2 flex flex-col gap-2">
      <FormField label={t('chats.replyLabel')} hint={t('chats.fromTeamNote')}>{(p) => <Textarea {...p} rows={3} maxLength={4000} placeholder={t('chats.replyPlaceholder')} value={body} onChange={(e) => setBody(e.target.value)} />}</FormField>
      <div className="flex gap-2">
        <Button size="sm" disabled={body.trim() === '' || act.isPending} onClick={send}>{t('chats.send')}</Button>
        <Button size="sm" variant="secondary" onClick={() => setOpen(false)}>{t('chats.cancel')}</Button>
      </div>
    </div>
  );
}

/** One message the team marked «visible to the client»: who wrote it, when, and what; a reply to a message shown here points at it. */
function Message({ token, message, parent }: { token: string; message: PortalChatMessageDto; parent: PortalChatMessageDto | undefined }) {
  const { t } = useTranslation('owner-portal');
  return (
    <li className="flex gap-3">
      <Avatar name={message.author || '—'} size="sm" />
      <div className="min-w-0 flex-1 rounded-2xl border border-neutral-200 bg-white p-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs text-muted"><b className="flex items-center gap-2 text-sm text-fg">{message.author || '—'}{message.mine && <Badge tone="info">{t('chats.you')}</Badge>}</b><time dateTime={message.createdAt}>{formatDateTime(message.createdAt)}</time></div>
        {parent && <p className="mt-1 line-clamp-1 rounded-lg bg-neutral-50 px-2 py-1 text-xs text-muted">{t('chats.replyTo', { text: parent.body })}</p>}
        <p className="mt-1 whitespace-pre-line break-words text-sm">{message.body}</p>
        {message.side === 'team' && <ReplyBox token={token} message={message} />}
      </div>
    </li>
  );
}

/** One conversation: the project's, or an item of the records tab the team shared. */
function Conversation({ token, title, rows, all }: { token: string; title: string; rows: PortalChatMessageDto[]; all: PortalChatMessageDto[] }) {
  const byId = new Map(all.map((m) => [m.id, m]));
  return (
    <section aria-label={title} className="flex flex-col gap-3 rounded-3xl bg-white/60 p-4">
      <h3 className="text-sm font-bold text-fg">{title}</h3>
      <ul className="flex flex-col gap-3">{rows.map((m) => <Message key={m.id} token={token} message={m} parent={m.parentId ? byId.get(m.parentId) : undefined} />)}</ul>
    </section>
  );
}

/** «Conversations»: only the messages the team marked visible to the client (the person answers a team message with a text; the API leaves out files and internal titles). */
export function PortalChats({ token }: { token: string }) {
  const { t } = useTranslation('owner-portal');
  const chats = usePortalChats(token);
  const rows = chats.data?.rows ?? [];
  if (chats.data && rows.length === 0) return <EmptyState icon={MessageSquare} title={t('chats.empty')} />;
  const project = rows.filter((m) => m.thread.kind === 'project');
  const items = rows.filter((m) => m.thread.kind === 'record');
  return (
    <div className="flex flex-col gap-4">
      {project.length > 0 && <Conversation token={token} title={t('chats.project')} rows={project} all={rows} />}
      {items.length > 0 && <Conversation token={token} title={t('chats.items')} rows={items} all={rows} />}
    </div>
  );
}
