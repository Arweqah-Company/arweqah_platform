import type { PortalChatMessageDto } from '@arweqah-platform/shared';
import { MessageSquare } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { formatDateTime } from '@/shared/lib/format-date';
import { Avatar, EmptyState } from '@/shared/ui';
import { usePortalChats } from './api';

/** One message the team marked «visible to the client»: who wrote it, when, and what; a reply to a message shown here points at it. */
function Message({ message, parent }: { message: PortalChatMessageDto; parent: PortalChatMessageDto | undefined }) {
  const { t } = useTranslation('owner-portal');
  return (
    <li className="flex gap-3">
      <Avatar name={message.author || '—'} size="sm" />
      <div className="min-w-0 flex-1 rounded-2xl border border-neutral-200 bg-white p-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs text-muted"><b className="text-sm text-fg">{message.author || '—'}</b><time dateTime={message.createdAt}>{formatDateTime(message.createdAt)}</time></div>
        {parent && <p className="mt-1 line-clamp-1 rounded-lg bg-neutral-50 px-2 py-1 text-xs text-muted">{t('chats.replyTo', { text: parent.body })}</p>}
        <p className="mt-1 whitespace-pre-line break-words text-sm">{message.body}</p>
      </div>
    </li>
  );
}

/** One conversation: the project's, or an item of the records tab the team shared. */
function Conversation({ title, rows, all }: { title: string; rows: PortalChatMessageDto[]; all: PortalChatMessageDto[] }) {
  const byId = new Map(all.map((m) => [m.id, m]));
  return (
    <section aria-label={title} className="flex flex-col gap-3 rounded-3xl bg-white/60 p-4">
      <h3 className="text-sm font-bold text-fg">{title}</h3>
      <ul className="flex flex-col gap-3">{rows.map((m) => <Message key={m.id} message={m} parent={m.parentId ? byId.get(m.parentId) : undefined} />)}</ul>
    </section>
  );
}

/** «Conversations»: only the messages the team marked visible to the client (read only; the API leaves out files and internal titles). */
export function PortalChats({ token }: { token: string }) {
  const { t } = useTranslation('owner-portal');
  const chats = usePortalChats(token);
  const rows = chats.data?.rows ?? [];
  if (chats.data && rows.length === 0) return <EmptyState icon={MessageSquare} title={t('chats.empty')} />;
  const project = rows.filter((m) => m.thread.kind === 'project');
  const items = rows.filter((m) => m.thread.kind === 'record');
  return (
    <div className="flex flex-col gap-4">
      {project.length > 0 && <Conversation title={t('chats.project')} rows={project} all={rows} />}
      {items.length > 0 && <Conversation title={t('chats.items')} rows={items} all={rows} />}
    </div>
  );
}
