import { PROJECT_REQUEST_COLUMNS, projectRequestCode, type ProjectRequestDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { formatDateTime } from '@/shared/lib/format-date';
import { KanbanColumn } from '@/shared/ui';
import { DirectionBadge, PriorityBadge, StateBadge } from './request-badges';
import { requestColumn } from './request-model';

/** One card: code, title, direction and priority, due moment and who holds it. A click opens the request. */
function RequestCard({ request, onOpen }: { request: ProjectRequestDto; onOpen: (r: ProjectRequestDto) => void }) {
  return (
    <li>
      <button type="button" onClick={() => onOpen(request)} className="flex w-full flex-col gap-2 rounded-2xl border border-neutral-200 bg-white p-3 text-start hover:border-link">
        <span className="text-xs font-bold" dir="ltr">{projectRequestCode(request.seq)}</span>
        <span className="font-medium">{request.title}</span>
        <span className="flex flex-wrap gap-1.5"><DirectionBadge origin={request.origin} /><PriorityBadge priority={request.priority} /></span>
        <span className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted"><span dir="ltr">{formatDateTime(request.dueAt)}</span><StateBadge request={request} /></span>
      </button>
    </li>
  );
}

/** The Kanban board: new, in progress, waiting for approval or confirmation, done. */
export function RequestBoard({ rows, onOpen }: { rows: ProjectRequestDto[]; onOpen: (r: ProjectRequestDto) => void }) {
  const { t } = useTranslation('projects');
  return (
    <div className="flex gap-3 overflow-x-auto pb-2">
      {PROJECT_REQUEST_COLUMNS.map((column) => {
        const cards = rows.filter((r) => requestColumn(r) === column);
        return (
          <KanbanColumn key={column} title={t(`requests.column.${column}`)} count={cards.length}>
            {cards.length === 0 ? <li className="py-4 text-center text-xs text-muted">{t('requests.noneInColumn')}</li> : cards.map((r) => <RequestCard key={r.id} request={r} onOpen={onOpen} />)}
          </KanbanColumn>
        );
      })}
    </div>
  );
}
