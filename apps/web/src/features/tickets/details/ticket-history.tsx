import { type LinkedTaskDto, type TicketDto, type TicketEventDto, type TicketEventType } from '@arweqah-platform/shared';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { useLinkedTasks } from '@/features/tasks';
import { Badge, DataTable, HistoryActor, HistoryWhen, MentionedText, type Column } from '@/shared/ui';
import { TicketFiles } from './ticket-files';

type EventTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';
type EventName = TicketEventType | 'files_added' | 'task_added';

const EVENT_TONE: Record<EventName, EventTone> = {
  created: 'info',
  reply: 'neutral',
  files_added: 'neutral',
  task_added: 'info',
  close_requested: 'warning',
  close_declined: 'danger',
  confirmed: 'success',
  auto_closed: 'neutral',
  closed_not_executed: 'danger',
  reopened: 'info',
  reassigned: 'info',
};

/** One line of the log: a step or a comment of the ticket, or a task added on it. */
interface LogRow {
  id: string;
  at: string;
  who: string | null;
  what: EventName;
  detail: ReactNode;
}

/** What a step carries beyond its name: the message that came with it, the person a ticket was handed to, and its files. */
function Detail({ ticketId, event }: { ticketId: string; event: TicketEventDto }) {
  const { t } = useTranslation('tickets');
  if (event.isDeleted) return <em className="text-muted">{t('reply.deleted')}</em>;
  const handedTo = event.type === 'reassigned' && event.replyTo ? t('events.reassignedTo', { name: event.replyTo.name }) : null;
  if (!handedTo && !event.body && event.attachments.length === 0) return <span className="text-muted">—</span>;
  return (
    <div className="flex flex-col gap-1">
      {handedTo && <span>{handedTo}</span>}
      {event.body && <MentionedText body={event.body} people={event.mentions} />}
      <TicketFiles ticketId={ticketId} event={event} />
    </div>
  );
}

function TaskDetail({ task }: { task: LinkedTaskDto }) {
  const label = <><span dir="ltr">{task.number}</span> · {task.title}</>;
  return (
    <div className="flex flex-col gap-1">
      {task.canOpen ? <Link to={`/tasks/${task.id}`} className="text-link hover:underline">{label}</Link> : <span>{label}</span>}
      <span className="text-muted">{task.assignee.name}</span>
    </div>
  );
}

const eventName = (e: TicketEventDto): EventName => (e.type === 'reply' && !e.body && e.attachments.length > 0 ? 'files_added' : e.type);

function useRows(ticket: TicketDto): LogRow[] {
  const tasks = useLinkedTasks(`/tickets/${ticket.id}`, !!ticket.abilities.viewTasks);
  const steps: LogRow[] = ticket.events.map((e) => ({ id: e.id, at: e.createdAt, who: e.actor?.name ?? null, what: eventName(e), detail: <Detail ticketId={ticket.id} event={e} /> }));
  const added: LogRow[] = (tasks.data?.items ?? []).map((x) => ({ id: x.id, at: x.createdAt, who: x.createdBy.name, what: 'task_added', detail: <TaskDetail task={x} /> }));
  return [...steps, ...added].sort((a, b) => a.at.localeCompare(b.at));
}

function useColumns(rows: LogRow[]): Column<LogRow>[] {
  const { t } = useTranslation('tickets');
  const number = new Map(rows.map((r, i) => [r.id, i + 1]));
  return [
    { id: 'n', header: '#', cell: (r) => number.get(r.id), className: 'w-10 tabular-nums text-muted' },
    { id: 'when', header: t('history.when'), cell: (r) => <HistoryWhen at={r.at} /> },
    { id: 'who', header: t('history.who'), cell: (r) => <HistoryActor name={r.who} systemLabel={t('timeline.system')} /> },
    { id: 'what', header: t('history.what'), cell: (r) => <Badge tone={EVENT_TONE[r.what]}>{t(`events.${r.what}`)}</Badge> },
    { id: 'detail', header: t('history.detail'), cell: (r) => r.detail },
  ];
}

/** The log tab (FR-305): everything added to the ticket, oldest first: its steps, comments, files and, for who sees them, its tasks. */
export function TicketHistory({ ticket }: { ticket: TicketDto }) {
  const { t } = useTranslation('tickets');
  const rows = useRows(ticket);
  const columns = useColumns(rows);
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-muted">{t('history.count', { count: rows.length })}</p>
      <DataTable caption={t('timeline.label')} columns={columns} rows={rows} rowKey={(r) => r.id} />
    </div>
  );
}
