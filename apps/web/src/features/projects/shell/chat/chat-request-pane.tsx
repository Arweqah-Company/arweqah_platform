import { ArrowRight, ExternalLink } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Alert, Badge, Button } from '@/shared/ui';
import { useProjectRequests } from '../../api';
import { RequestConversation } from '../requests/request-conversation';

/** The conversation inside a request, continued from the conversations page with the request's own box: replies, likes, files and mentions, under the same keys. */
export function ChatRequestPane({ projectId, requestId, onBack }: { projectId: string; requestId: string; onBack: () => void }) {
  const { t } = useTranslation('projects');
  const request = (useProjectRequests(projectId).data ?? []).find((r) => r.id === requestId);
  if (!request) return <Alert tone="danger">{t('chat.loadError')}</Alert>;
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3" data-testid="chat-thread">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 pb-3">
        <div className="flex min-w-0 items-center gap-2">
          <Button variant="secondary" size="sm" className="lg:hidden" onClick={onBack} aria-label={t('chat.back')}><ArrowRight className="size-4 rtl:rotate-0 ltr:rotate-180" aria-hidden /></Button>
          <div className="min-w-0">
            <p className="text-xs text-muted">{`${t('chat.crumbProject')} › ${t('shell.tab.requests')}`}</p>
            <h3 className="flex flex-wrap items-center gap-2 truncate text-base font-bold">{request.title}<Badge tone="neutral">{t('chat.requestBadge')}</Badge></h3>
          </div>
        </div>
        <Link className="inline-flex items-center gap-1 text-sm font-medium text-link" to={`/projects/${projectId}/requests?open=${request.id}`}><ExternalLink className="size-4" aria-hidden />{t('chat.openRequest')}</Link>
      </header>
      <div className="min-h-48 flex-1 overflow-y-auto"><RequestConversation projectId={projectId} request={request} /></div>
    </div>
  );
}
