import type { PlanRowDto } from '@arweqah-platform/shared';
import { ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { formatDate } from '@/shared/lib/format-date';
import { formatNumber } from '@/shared/lib/format-number';
import { formatLink } from '@arweqah-platform/shared';
import { Badge, Avatar } from '@/shared/ui';
import type { ReactNode } from 'react';
import { PLAN_COLUMNS, type PlanColumn } from './plan-columns';
import { ProgressCell } from './progress-cell';

const INDENT = ['ps-0', 'ps-4', 'ps-8', 'ps-12'] as const;
const STATUS_TONE = { not_started: 'neutral', in_progress: 'info', done: 'success', late: 'danger' } as const;

interface Props {
  projectId: string;
  rows: PlanRowDto[];
  collapsed: ReadonlySet<string>;
  onToggle: (id: string) => void;
  canUpdateProgress: boolean;
  visible: ReadonlySet<PlanColumn>;
}

/** A plan row's name: its level indents it, a parent has the open / close arrow, and a milestone says so. */
function NameCell({ row, closed, onToggle }: { row: PlanRowDto; closed: boolean; onToggle: () => void }) {
  const { t } = useTranslation('projects');
  return (
    <span className={`flex items-center gap-1.5 ${INDENT[row.level] ?? INDENT[3]}`}>
      {row.leaf ? <span className="inline-block w-6" /> : <button type="button" aria-expanded={!closed} aria-label={t(closed ? 'plan.expand' : 'plan.collapse', { name: row.name })} onClick={onToggle} className="grid size-6 place-items-center rounded-md text-link hover:bg-neutral-50"><ChevronDown className={`size-4 transition-transform ${closed ? '-rotate-90 rtl:rotate-90' : ''}`} aria-hidden /></button>}
      <span className={row.level < 2 ? 'font-bold' : ''}>{row.name}</span>
      {row.milestone && <Badge tone="warning">{t('plan.milestone')}</Badge>}
      {row.conflict && <Badge tone="danger">{t('plan.conflict')}</Badge>}
    </span>
  );
}

/** The plan table: # (WBS), the item as a collapsible tree, the person in charge, planned start and end, days, progress and status. A parent's dates, days and progress are calculated from its leaves and shown plainly. */
export function PlanTable({ projectId, rows, collapsed, onToggle, canUpdateProgress, visible }: Props) {
  const { t } = useTranslation('projects');
  const head = 'whitespace-nowrap bg-neutral-50 px-3 py-2.5 text-start text-sm font-medium text-muted';
  return (
    <div className="max-h-[70vh] overflow-auto rounded-3xl border border-neutral-200 bg-white">
      <table className="w-full min-w-[56rem] border-separate border-spacing-0 text-sm">
        <caption className="sr-only">{t('shell.tab.plan')}</caption>
        <thead className="sticky top-0 z-10">
          <tr>
            <th scope="col" className={head}>#</th>
            <th scope="col" className={head}>{t('plan.col.item')}</th>
            {visible.has('assignee') && <th scope="col" className={head}>{t('plan.col.assignee')}</th>}
            {visible.has('start') && <th scope="col" className={head}>{t('plan.col.start')}</th>}
            {visible.has('end') && <th scope="col" className={head}>{t('plan.col.end')}</th>}
            {visible.has('days') && <th scope="col" className={head}>{t('plan.col.days')}</th>}
            {visible.has('progress') && <th scope="col" className={head}>{t('plan.col.progress')}</th>}
            {visible.has('status') && <th scope="col" className={head}>{t('plan.col.status')}</th>}
            {visible.has('deps') && <th scope="col" className={head}>{t('plan.col.deps')}</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => <PlanRow key={row.id} row={row} projectId={projectId} closed={collapsed.has(row.id)} onToggle={() => onToggle(row.id)} editable={canUpdateProgress} visible={visible} />)}
        </tbody>
      </table>
    </div>
  );
}

/** The person in charge of a row (a parent has none). */
function AssigneeView({ row }: { row: PlanRowDto }) {
  const { i18n } = useTranslation('projects');
  if (!row.assignee) return <span className="text-muted">{row.leaf ? '—' : ''}</span>;
  const person = (i18n.language === 'ar' ? row.assignee.nameAr : row.assignee.nameEn) || row.assignee.nameAr;
  return <span className="flex items-center gap-2"><Avatar name={person} size="sm" />{person}</span>;
}

function StatusView({ status }: { status: PlanRowDto['status'] }) {
  const { t } = useTranslation('projects');
  return status ? <Badge tone={STATUS_TONE[status]}>{t(`plan.status.${status}`)}</Badge> : null;
}

const CELL = 'border-t border-neutral-200 px-3 py-2';

/** One row of the plan table: the cells of the visible columns. */
function PlanRow({ row, projectId, closed, onToggle, editable, visible }: { row: PlanRowDto; projectId: string; closed: boolean; onToggle: () => void; editable: boolean; visible: ReadonlySet<PlanColumn> }) {
  const cells: Record<PlanColumn, ReactNode> = {
    assignee: <AssigneeView row={row} />,
    start: <span dir="ltr">{row.start ? formatDate(row.start) : '—'}</span>,
    end: <span dir="ltr">{row.end ? formatDate(row.end) : '—'}</span>,
    days: <span dir="ltr">{row.days ? formatNumber(row.days) : '—'}</span>,
    progress: <ProgressCell projectId={projectId} row={row} editable={editable} />,
    status: <StatusView status={row.status} />,
    deps: <span dir="ltr" className={row.dependencies.length ? '' : 'text-muted'}>{row.dependencies.length ? row.dependencies.map((d) => formatLink(d.predecessorWbs, d.type, d.lag)).join(', ') : '—'}</span>,
  };
  return (
    <tr className={row.leaf ? '' : 'bg-neutral-50'}>
      <td className={`${CELL} text-muted`}><span dir="ltr">{row.wbs}</span></td>
      <td className={CELL}><NameCell row={row} closed={closed} onToggle={onToggle} /></td>
      {PLAN_COLUMNS.filter((c) => visible.has(c)).map((c) => <td key={c} className={CELL}>{cells[c]}</td>)}
    </tr>
  );
}
