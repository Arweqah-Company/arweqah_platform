import type { ProjectRequestDto, ProjectRequestMessageDto } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert } from '@/shared/ui';
import { errorMessage } from '@/shared/lib/error-message';
import { useRequestMessages } from '../../api';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';
import { MessageComposer } from './message-composer';
import { MessageItem } from './message-item';
import { threadsOf } from './message-threads';

/** The threads: a first message with its replies under it. */
function Threads({ projectId, requestId, messages, onReply }: { projectId: string; requestId: string; messages: ProjectRequestMessageDto[]; onReply: (m: ProjectRequestMessageDto) => void }) {
  return (
    <ul className="flex flex-col gap-3">
      {threadsOf(messages).map(({ root, replies }) => (
        <li key={root.id}>
          <ul className="flex flex-col gap-2">
            <MessageItem projectId={projectId} requestId={requestId} message={root} onReply={onReply} />
            {replies.map((r) => <MessageItem key={r.id} projectId={projectId} requestId={requestId} message={r} reply onReply={onReply} />)}
          </ul>
        </li>
      ))}
    </ul>
  );
}

/** The conversation inside a request: threads of messages with replies, and the box to write. It exists only for a request shared with the owner party (or one that came from it) and for a role that holds the conversation key. */
export function RequestConversation({ projectId, request }: { projectId: string; request: ProjectRequestDto }) {
  const { t } = useTranslation('projects');
  const { can } = useProjectKeys(projectId);
  const [replyTo, setReplyTo] = useState<ProjectRequestMessageDto | null>(null);
  const shown = can(PROJECT_KEYS.chatView) && (request.origin === 'owner' || request.sharedWithOwner);
  const query = useRequestMessages(projectId, request.id, shown);
  if (!shown) return null;
  const messages = query.data ?? [];
  return (
    <section aria-label={t('requests.chat.title')} className="flex flex-col gap-3 rounded-2xl border border-neutral-200 p-3">
      <b className="text-sm">{t('requests.chat.titleCount', { n: messages.filter((m) => !m.deleted).length })}</b>
      {request.rejectedByOwner && <Alert tone="warning">{t('requests.chat.rejectedHint')}</Alert>}
      {query.error && <Alert tone="danger">{errorMessage(t, query.error)}</Alert>}
      {query.data && threadsOf(messages).length === 0 && <p className="text-sm text-muted">{t('requests.chat.empty')}</p>}
      <Threads projectId={projectId} requestId={request.id} messages={messages} onReply={setReplyTo} />
      <MessageComposer projectId={projectId} requestId={request.id} replyTo={replyTo} onCancelReply={() => setReplyTo(null)} />
    </section>
  );
}
