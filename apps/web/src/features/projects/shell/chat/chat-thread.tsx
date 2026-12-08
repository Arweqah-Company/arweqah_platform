import type { ChatMessageDto, ChatThreadDto } from '@arweqah-platform/shared';
import { ArrowRight, ExternalLink } from 'lucide-react';
import { Fragment, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { ExchangeButtons } from '@/shared/data-exchange/exchange-buttons';
import type { ExportColumn } from '@/shared/data-exchange/types';
import { formatDateTime } from '@/shared/lib/format-date';
import { Alert, Badge, Button, EmptyState } from '@/shared/ui';
import { MessageSquare } from 'lucide-react';
import { readCall, useChatCall, useChatThread } from '../../chat-api';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';
import { threadsOf } from '../requests/message-threads';
import { ChatComposer } from './chat-composer';
import { ChatMessage } from './chat-message';
import { dayOf, firstUnreadId, plainText } from './chat-model';

/** What a thread owes the reader on opening it: it counts as read, and the «new» line keeps where it began when they opened it (the thread is remounted per conversation, so the first read is kept). */
function useOpened(projectId: string, threadRef: string, data: ChatThreadDto | undefined): string | null {
  const call = useChatCall(projectId);
  const [first, setFirst] = useState<{ at: string | null } | null>(null);
  if (data && first === null) setFirst({ at: data.readAt });
  const unread = data?.thread.unread ?? 0;
  useEffect(() => {
    if (unread > 0) void call.mutateAsync(readCall(threadRef)).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reading once per thread opened or per new unread count
  }, [threadRef, unread]);
  return first?.at ?? null;
}

function exportColumns(t: (k: string) => string): ExportColumn<ChatMessageDto>[] {
  return [
    { id: 'at', header: t('chat.export.at'), value: (m) => formatDateTime(m.createdAt) },
    { id: 'author', header: t('chat.export.author'), value: (m) => m.author?.nameAr ?? '' },
    { id: 'body', header: t('chat.export.body'), value: (m) => (m.deleted ? '' : plainText(m)) },
    { id: 'visible', header: t('chat.export.visible'), value: (m) => (m.sharedWithOwner ? t('reports.yes') : t('reports.no')) },
  ];
}

function Header({ projectId, data, title, onBack }: { projectId: string; data: ChatThreadDto; title: string; onBack: () => void }) {
  const { t } = useTranslation('projects');
  const { can } = useProjectKeys(projectId);
  const messages = data.messages;
  return (
    <header className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 pb-3">
      <div className="flex min-w-0 items-center gap-2">
        <Button variant="secondary" size="sm" className="lg:hidden" onClick={onBack} aria-label={t('chat.back')}><ArrowRight className="size-4 rtl:rotate-0 ltr:rotate-180" aria-hidden /></Button>
        <div className="min-w-0">
          <p className="text-xs text-muted">{data.thread.kind === 'project' ? t('chat.crumbProject') : `${t('chat.crumbProject')} › ${t('chat.crumbRecords')}`}</p>
          <h3 className="flex flex-wrap items-center gap-2 truncate text-base font-bold">{title}{data.thread.kind === 'record' && <Badge tone="neutral">{t('chat.recordBadge')}</Badge>}</h3>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {data.thread.kind === 'record' && <Link className="inline-flex items-center gap-1 text-sm font-medium text-link" to={`/projects/${projectId}/records?open=${data.thread.ref}`}><ExternalLink className="size-4" aria-hidden />{t('chat.openItem')}</Link>}
        <ExchangeButtons can={can} permissions={{ export: PROJECT_KEYS.chatExport }} exporting={{ columns: exportColumns(t as never), filename: 'conversation', pageRows: messages, total: messages.length, loadAll: async () => messages }} />
      </div>
    </header>
  );
}

/** The messages grouped in threads (a first message with its replies), with a separator for each day and a «new messages» line before the first one the reader has not seen. */
function Messages({ projectId, threadRef, messages, readAt, onReply }: { projectId: string; threadRef: string; messages: ChatMessageDto[]; readAt: string | null; onReply: (m: ChatMessageDto) => void }) {
  const { t } = useTranslation('projects');
  const newId = firstUnreadId(messages, readAt);
  const threads = threadsOf(messages);
  return (
    <ul className="flex flex-col gap-4" aria-label={t('chat.messages')}>
      {threads.map(({ root, replies }, i) => {
        const day = dayOf(root.createdAt);
        const separator = i === 0 || dayOf((threads[i - 1] as (typeof threads)[number]).root.createdAt) !== day;
        return (
          <Fragment key={root.id}>
            {separator && <li className="text-center text-xs text-muted" aria-hidden>{day}</li>}
            {newId === root.id && <li className="flex items-center gap-2 text-xs font-bold text-orange-700" role="separator"><span className="h-px flex-1 bg-orange-700/40" />{t('chat.newMessages')}<span className="h-px flex-1 bg-orange-700/40" /></li>}
            <li className="flex flex-col gap-2">
              <ChatMessage projectId={projectId} threadRef={threadRef} message={root} onReply={onReply} />
              {replies.map((r) => <div key={r.id} className="ms-10">{newId === r.id && <p role="separator" className="mb-1 text-xs font-bold text-orange-700">{t('chat.newMessages')}</p>}<ChatMessage projectId={projectId} threadRef={threadRef} message={r} nested onReply={onReply} /></div>)}
            </li>
          </Fragment>
        );
      })}
    </ul>
  );
}

/** The thread on the left of the inbox: path and title, the messages, and the box to write. */
export function ChatThread({ projectId, threadRef, onBack }: { projectId: string; threadRef: string; onBack: () => void }) {
  const { t } = useTranslation('projects');
  const query = useChatThread(projectId, threadRef);
  const [replyTo, setReplyTo] = useState<ChatMessageDto | null>(null);
  const readAt = useOpened(projectId, threadRef, query.data);
  if (query.error) return <Alert tone="danger">{t('chat.loadError')}</Alert>;
  const data = query.data;
  if (!data) return <div role="status" aria-label={t('chat.loading')} className="h-40 animate-pulse rounded-2xl bg-neutral-50" />;
  const title = data.thread.kind === 'project' ? t('chat.projectThread') : data.thread.title;
  const visible = data.messages.filter((m) => !m.deleted || data.messages.some((x) => x.parentId === m.id));
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3" data-testid="chat-thread">
      <Header projectId={projectId} data={data} title={title} onBack={onBack} />
      <div className="min-h-48 flex-1 overflow-y-auto">
        {visible.length === 0 ? <EmptyState icon={MessageSquare} title={t('chat.emptyThread')} /> : <Messages projectId={projectId} threadRef={threadRef} messages={data.messages} readAt={readAt} onReply={setReplyTo} />}
      </div>
      <ChatComposer projectId={projectId} threadRef={threadRef} replyTo={replyTo} onCancelReply={() => setReplyTo(null)} />
    </div>
  );
}
