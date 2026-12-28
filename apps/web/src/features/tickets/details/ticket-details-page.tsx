import { Can } from '@/core/permissions/can';
import { CorePermission, formatTicketNumber, type TicketDto } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';
import { errorMessage } from '@/shared/lib/error-message';
import { Alert, PageHeader, tabId, Tabs, type TabItem } from '@/shared/ui';
import { LinkedTasksPanel, useLinkedTasks } from '@/features/tasks';
import { usePermissions } from '@/core/permissions/can';
import { useTicket } from '../api';
import { ProblemFixCard } from '../problem-fix/problem-fix-card';
import { ReplyBox } from './reply-box';
import { TicketCard } from './ticket-card';
import { TicketRatingCard } from './ticket-rating-card';
import { TicketPageArchive } from '../archive/ticket-archive-buttons';
import { TicketActions } from './ticket-actions';
import { TicketHistory } from './ticket-history';
import { TicketTimeline } from './ticket-timeline';

type PageTab = 'comments' | 'tasks' | 'history';
const PANEL = 'ticket-panel';

function Conversation({ ticket }: { ticket: TicketDto }) {
  const { t } = useTranslation('tickets');
  return (
    <>
      <TicketTimeline ticket={ticket} />
      {ticket.abilities.reply ? <Can permission={CorePermission.TicketsReply}><ReplyBox ticketId={ticket.id} confirming={ticket.abilities.confirmClose} /></Can> : <Alert tone="info">{t('reply.closedNote')}</Alert>}
    </>
  );
}

/** The conversation (first), the tasks (only for who carries the ticket out) and the log. */
function TicketTabs({ ticket }: { ticket: TicketDto }) {
  const { t } = useTranslation('tickets');
  const [tab, setTab] = useState<PageTab>('comments');
  const viewTasks = !!ticket.abilities.viewTasks;
  const canCreate = usePermissions().can(CorePermission.TicketsCreateTask) && !!ticket.abilities.createTask;
  const tasks = useLinkedTasks(`/tickets/${ticket.id}`, viewTasks);
  const tabs: TabItem<PageTab>[] = [
    { id: 'comments', label: t('pageTabs.comments') },
    ...(viewTasks ? [{ id: 'tasks' as const, label: t('pageTabs.tasks'), count: tasks.data?.items.length }] : []),
    { id: 'history', label: t('pageTabs.history') },
  ];
  return (
    <div className="min-w-0 lg:order-first">
      <Tabs tabs={tabs} value={tab} onChange={setTab} label={t('pageTabs.label')} panelId={PANEL} />
      <div role="tabpanel" id={PANEL} aria-labelledby={tabId(tab)} className="flex flex-col gap-5">
        {tab === 'comments' && <Conversation ticket={ticket} />}
        {tab === 'tasks' && <LinkedTasksPanel base={`/tickets/${ticket.id}`} canCreate={canCreate} />}
        {tab === 'history' && <TicketHistory ticket={ticket} />}
      </div>
    </div>
  );
}

/** Two columns: the ticket and its buttons in one full-height card, beside the tabs (FR-303). On a narrow screen the card comes first. */
export function TicketDetailsPage() {
  const { t } = useTranslation('tickets');
  const { t: tc } = useTranslation();
  const { id } = useParams();
  const query = useTicket(id);
  if (query.isError) return <Alert>{errorMessage(tc, query.error)}</Alert>;
  const ticket = query.data;
  if (!ticket) return <p role="status" className="text-sm text-muted">{t('loading')}</p>;
  return (
    <>
      <PageHeader title={`${formatTicketNumber(ticket.number)} · ${ticket.title}`} description={t('details.pageHint')} />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="min-w-0">
          <TicketCard ticket={ticket}>
            <TicketRatingCard ticket={ticket} />
            <TicketActions ticket={ticket} />
            <ProblemFixCard ticket={ticket} />
            <TicketPageArchive ticket={ticket} />
          </TicketCard>
        </div>
        <TicketTabs ticket={ticket} />
      </div>
    </>
  );
}
