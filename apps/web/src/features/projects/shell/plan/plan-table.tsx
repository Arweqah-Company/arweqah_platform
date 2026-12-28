import type { Float, PlanRowDto } from '@arweqah-platform/shared';
import { ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { formatDate } from '@/shared/lib/format-date';
import { formatNumber } from '@/shared/lib/format-number';
import { formatLink, projectKeyOf } from '@arweqah-platform/shared';
import { Badge, Avatar } from '@/shared/ui';
import type { ReactNode } from 'react';
import { ToneDot } from './tone-dot';
import { ResizableTh } from './column-widths';
import { PLAN_COLUMNS, type PlanColumn } from './plan-columns';
import { ProgressCell } from './progress-cell';
import { ItemTasksButton, ItemTasksSummary } from '../item-tasks';
import { useProjectKeys } from '../project-access';

const INDENT = ['ps-0', 'ps-4', 'ps-8', 'ps-12'] as const;
const STATUS_TONE = { not_started: 'neutral', in_progress: 'info', done: 'success', late: 'danger' } as const;

interface Props {
  projectId: string;
  rows: PlanRowDto[];
  collapsed: ReadonlySet<string>;
  onToggle: (id: string) => void;
  canUpdateProgress: boolean;
  visible: ReadonlySet<PlanColumn>;
  /** Next to the time chart: no frame of its own and rows of a fixed height, so the two line up row for row. */
  beside?: boolean;
  /** Float per row (working days), for the float column; with the critical view on, a row with float ≤ 2 shows it as a badge. */
  floats?: ReadonlyMap<string, Float>;
  showCritical?: boolean;
}

/** A plan row's name: its level indents it, a parent has the open / close arrow, and a milestone says so. */
function NameCell({ row, closed, onToggle }: { row: PlanRowDto; closed: boolean; onToggle: () => void }) {
  const { t } = useTranslation('projects');
  return (
    <span className={`flex items-center gap-1.5 ${INDENT[row.level] ?? INDENT[3]}`}>
      {row.leaf ? <span className="inline-block w-6" /> : <button type="button" aria-expanded={!closed} aria-label={t(closed ? 'plan.expand' : 'plan.collapse', { name: row.name })} onClick={onToggle} className="grid size-6 place-items-center rounded-md text-link hover:bg-neutral-50"><ChevronDown className={`size-4 transition-transform ${closed ? '-rotate-90 rtl:rotate-90' : ''}`} aria-hidden /></button>}
      <ToneDot tone={row.tone} />
      <span className={row.level < 2 ? 'font-bold' : ''}>{row.name}</span>
      {row.milestone && <Badge tone="warning">{t('plan.milestone')}</Badge>}
      {row.conflict && <Badge tone="danger">{t('plan.conflict')}</Badge>}
    </span>
  );
}

/** The plan table: # (WBS), the item as a collapsible tree, the person in charge, planned start and end, days, progress and status. A parent's dates, days and progress are calculated from its leaves and shown plainly. */
export function PlanTable({ projectId, rows, collapsed, onToggle, canUpdateProgress, visible, beside, floats, showCritical }: Props) {
  const { t } = useTranslation('projects');
  const head = 'whitespace-nowrap bg-neutral-50 px-3 py-2.5 text-start text-sm font-medium text-muted';
  // Beside the chart a column would not fit: the tasks are an icon next to the name there (FR-299أ).
  const tasksColumn = useProjectKeys(projectId).can(projectKeyOf('tasks', 'view')) && !beside;
  return (
    <div className={beside ? 'shrink-0 bg-white' : 'max-h-[70vh] overflow-auto rounded-3xl border border-neutral-200 bg-white'}>
      <table className={`w-full border-separate border-spacing-0 text-sm ${beside ? 'min-w-[22rem]' : 'min-w-[56rem]'}`}>
        <caption className="sr-only">{t('shell.tab.plan')}</caption>
        <thead className="sticky top-0 z-10">
          <tr className={beside ? 'h-14' : ''}>
            <ResizableTh id="wbs" className={head}>#</ResizableTh>
            <ResizableTh id="item" className={head}>{t('plan.col.item')}</ResizableTh>
            {PLAN_COLUMNS.filter((c) => visible.has(c)).map((c) => <ResizableTh key={c} id={c} className={head}>{t(`plan.col.${c}`)}</ResizableTh>)}
            {tasksColumn && <th scope="col" className={head}>{t('itemTasksColumn')}</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => <PlanRow key={row.id} row={row} projectId={projectId} closed={collapsed.has(row.id)} onToggle={() => onToggle(row.id)} editable={canUpdateProgress} visible={visible} fixed={beside} float={floats?.get(row.id)} showCritical={!!showCritical} tasksColumn={tasksColumn} />)}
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

const DayView = ({ value }: { value: string | null }) => <span dir="ltr" className={value ? '' : 'text-muted'}>{value ? formatDate(value) : '—'}</span>;

/** Days the end is after the baseline end: «+N» red, «−N» green, «0». */
function DeviationView({ row }: { row: PlanRowDto }) {
  const { t } = useTranslation('projects');
  if (row.deviation === null) return <span className="text-muted">—</span>;
  const tone = row.deviation > 0 ? 'danger' : row.deviation < 0 ? 'success' : 'neutral';
  return <Badge tone={tone}><span dir="ltr">{row.deviation > 0 ? '+' : row.deviation < 0 ? '−' : ''}{formatNumber(Math.abs(row.deviation))}</span> {t('plan.daysShort')}</Badge>;
}

const NEW_ONLY = <span className="text-muted" />;

/** Float in working days, empty for a done row or a parent; a badge when the critical view is on and it is 2 or less. */
function FloatView({ row, float, showCritical }: { row: PlanRowDto; float: Float | undefined; showCritical: boolean }) {
  if (!row.leaf || !float || row.progress >= 100 || row.actualEnd) return null;
  const text = `${float.float < 0 ? '−' : ''}${formatNumber(Math.abs(float.float))}`;
  if (showCritical && float.float <= 2) return <Badge tone={float.float <= 0 ? 'danger' : 'warning'}><span dir="ltr">{text}</span></Badge>;
  return <span dir="ltr" className={float.float < 0 ? 'text-danger' : ''}>{text}</span>;
}

/** The level's name, or «milestone» for a leaf marked as one. */
function TypeView({ row }: { row: PlanRowDto }) {
  const { t } = useTranslation('projects');
  return <>{row.milestone && row.leaf ? t('plan.milestone') : t(`plan.levelName.${row.level}`)}</>;
}

/** The cells that are not dates, people or progress: code, type, float, milestone mark and the note; delivery, payment and comments wait for the release that builds them. */
const extraCells = (row: PlanRowDto, float: Float | undefined, showCritical: boolean): Pick<Record<PlanColumn, ReactNode>, 'code' | 'type' | 'float' | 'milestone' | 'delivery' | 'payment' | 'comments' | 'note' | 'baselineStart' | 'baselineEnd'> => ({
  code: <span dir="ltr">{row.wbs}</span>,
  type: <TypeView row={row} />,
  float: <FloatView row={row} float={float} showCritical={showCritical} />,
  milestone: row.leaf && row.milestone ? <span title="◆" aria-hidden="true">◆</span> : null,
  delivery: NEW_ONLY,
  payment: NEW_ONLY,
  comments: NEW_ONLY,
  note: <span title={row.note}>{row.note}</span>,
  baselineStart: <DayView value={row.baselineStart} />,
  baselineEnd: <DayView value={row.baselineEnd} />,
});

const CELL = 'border-t border-neutral-200 px-3 py-2';

/** One row of the plan table: the cells of the visible columns. */
function PlanRow({ row, projectId, closed, onToggle, editable, visible, fixed, float, showCritical, tasksColumn }: { tasksColumn: boolean; float: Float | undefined; showCritical: boolean; row: PlanRowDto; projectId: string; closed: boolean; onToggle: () => void; editable: boolean; visible: ReadonlySet<PlanColumn>; fixed?: boolean }) {
  const cells: Record<PlanColumn, ReactNode> = {
    ...extraCells(row, float, showCritical),
    assignee: <AssigneeView row={row} />,
    start: <span dir="ltr">{row.start ? formatDate(row.start) : '—'}</span>,
    end: <span dir="ltr">{row.end ? formatDate(row.end) : '—'}</span>,
    days: <span dir="ltr">{row.days ? formatNumber(row.days) : '—'}</span>,
    progress: <ProgressCell projectId={projectId} row={row} editable={editable} />,
    status: <StatusView status={row.status} />,
    deviation: <DeviationView row={row} />,
    actualStart: <DayView value={row.actualStart} />,
    actualEnd: <DayView value={row.actualEnd} />,
    noEarlierThan: <DayView value={row.noEarlierThan} />,
    bindingDate: <DayView value={row.bindingDate} />,
    deps: <span dir="ltr" className={row.dependencies.length ? '' : 'text-muted'}>{row.dependencies.length ? row.dependencies.map((d) => formatLink(d.predecessorNum, d.type, d.lag)).join(', ') : '—'}</span>,
  };
  return (
    <tr id={`plan-row-${row.id}`} className={`${row.leaf ? '' : 'bg-neutral-50'} ${fixed ? 'h-10 [&>td]:py-0' : ''}`}>
      <td className={`${CELL} text-muted`}><span dir="ltr">{row.num}</span></td>
      <td className={CELL}><div className="flex items-center gap-1"><div className="min-w-0 flex-1"><NameCell row={row} closed={closed} onToggle={onToggle} /></div>{fixed && <ItemTasksButton projectId={projectId} kind="plan" id={row.id} title={row.name} />}</div></td>
      {PLAN_COLUMNS.filter((c) => visible.has(c)).map((c) => <td key={c} className={CELL}>{cells[c]}</td>)}
      {tasksColumn && <td className={CELL}><ItemTasksSummary projectId={projectId} kind="plan" id={row.id} title={row.name} /></td>}
    </tr>
  );
}
