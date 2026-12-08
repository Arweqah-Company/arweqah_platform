import { CHAT_PROJECT_REF } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { cn } from '@/shared/lib/cn';
import { useChatThreads } from '../../chat-api';
import { ChatInbox } from './chat-inbox';
import { ChatRequestPane } from './chat-request-pane';
import type { InboxFilter, SourceFilter } from './chat-model';
import { ChatThread } from './chat-thread';

/** The «Conversations» tab: an inbox of the project's conversation and one per item of the records tab on one side, the open thread on the other (on a phone one at a time). */
export function ChatTab({ projectId }: { projectId: string }) {
  const { t } = useTranslation('projects');
  const threads = useChatThreads(projectId);
  // A link to a conversation (a mention notice) opens that thread.
  const wanted = useSearchParams()[0].get('thread');
  const [selected, setSelected] = useState<string>(wanted ?? CHAT_PROJECT_REF);
  const [open, setOpen] = useState(wanted !== null);
  const [term, setTerm] = useState('');
  const [filter, setFilter] = useState<InboxFilter>('all');
  const [source, setSource] = useState<SourceFilter>('all');
  const isRequest = threads.data?.rows.find((r) => r.ref === selected)?.kind === 'request';
  return (
    <section aria-label={t('shell.tab.chat')} className="flex flex-col gap-3" data-tour="project-chat">
      <p className="text-sm text-muted">{t('chat.description')}</p>
      <div className="grid gap-4 lg:h-[34rem] lg:grid-cols-[22rem_1fr]">
        <div className={cn('flex min-h-0 flex-col', open && 'hidden lg:flex')}>
          <ChatInbox projectId={projectId} data={threads.data} selected={selected} term={term} filter={filter} source={source} onSource={setSource} onTerm={setTerm} onFilter={setFilter} onSelect={(ref) => { setSelected(ref); setOpen(true); }} />
        </div>
        <div className={cn('flex min-h-0 flex-col rounded-[var(--radius-panel)] border border-neutral-200 bg-white p-4', !open && 'hidden lg:flex')}>
          {isRequest ? <ChatRequestPane key={selected} projectId={projectId} requestId={selected} onBack={() => setOpen(false)} /> : <ChatThread key={selected} projectId={projectId} threadRef={selected} onBack={() => setOpen(false)} />}
        </div>
      </div>
    </section>
  );
}
