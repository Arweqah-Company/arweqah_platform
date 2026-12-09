import type { PortalPlanRowDto } from '@arweqah-platform/shared';
import { ChevronDown, ChevronsDownUp, ChevronsUpDown, GanttChart, ListTree, Table2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatDate } from '@/shared/lib/format-date';
import { Badge, Button, DataTable, EmptyState, ListToolbar, ListToolbarPanel, ProgressBar, type Column, type FilterField } from '@/shared/ui';
import { useViewMode } from '@/shared/lib/use-view-mode';
import { usePortalPlan } from './api';
import { foldable, foldedAtStart, summarize, visibleRows, type PlanFilter } from './plan-view';
import { PortalPlanSummary } from './portal-plan-summary';
import { PortalPlanTimeline } from './portal-plan-timeline';

const TONE = { not_started: 'neutral', in_progress: 'info', done: 'success', late: 'danger' } as const;
const HEAD_PAD = ['ps-0', 'ps-5', 'ps-10', 'ps-14'];
const LEAF_PAD = ['ps-6', 'ps-11', 'ps-16', 'ps-20'];
type PlanView = 'tree' | 'timeline';
const STATUSES = ['late', 'in_progress', 'done', 'not_started'] as const;

/** The name cell: an arrow that folds the rows under a heading, indented by level. */
function NameCell({ row, folded, onToggle }: { row: PortalPlanRowDto; folded: boolean; onToggle: (id: string) => void }) {
  const { t } = useTranslation('owner-portal');
  const level = Math.min(3, Math.max(0, row.level - 1));
  if (row.leaf) return <span className={`inline-block ${LEAF_PAD[level]}`}>{row.name}</span>;
  return (
    <button type="button" aria-expanded={!folded} aria-label={`${folded ? t('plan.open') : t('plan.fold')} ${row.name}`} className={`inline-flex items-center gap-1 font-bold ${HEAD_PAD[level]}`} onClick={() => onToggle(row.id)}>
      <ChevronDown className={`size-4 shrink-0 transition-transform ${folded ? '-rotate-90 rtl:rotate-90' : ''}`} aria-hidden />
      {row.name}
    </button>
  );
}

/** The search, the status filter, fold buttons (tree only) and the view switch. */
function PlanToolbar({ rows, view, setView, filter, setFilter, setFolded }: { rows: PortalPlanRowDto[]; view: PlanView; setView: (v: PlanView) => void; filter: PlanFilter; setFilter: (f: PlanFilter) => void; setFolded: (f: Set<string>) => void }) {
  const { t } = useTranslation('owner-portal');
  const fields: FilterField[] = [{ id: 'status', label: t('plan.status'), type: 'select', options: STATUSES.map((s) => ({ value: s, label: t(`plan.statuses.${s}`) })) }];
  const folding = view === 'tree' && foldable(rows).length > 0 && (
    <>
      <Button variant="secondary" size="sm" onClick={() => setFolded(new Set())}><ChevronsUpDown className="size-4" aria-hidden />{t('plan.openAll')}</Button>
      <Button variant="secondary" size="sm" onClick={() => setFolded(new Set(foldable(rows)))}><ChevronsDownUp className="size-4" aria-hidden />{t('plan.foldAll')}</Button>
    </>
  );
  const choices = [{ id: 'tree', label: t('plan.views.tree'), icon: Table2 }, { id: 'timeline', label: t('plan.views.timeline'), icon: GanttChart }];
  return <ListToolbar search={{ value: filter.q, onChange: (q) => setFilter({ ...filter, q }), label: t('plan.search'), placeholder: t('plan.search') }} filters={{ fields, values: filter.status ? { status: filter.status } : {}, onChange: (v) => setFilter({ ...filter, status: v.status ?? '' }) }} actions={folding} view={{ value: view, onChange: setView as (mode: never) => void, choices }} />;
}

function usePlanColumns(closed: Set<string>, toggle: (id: string) => void): Column<PortalPlanRowDto>[] {
  const { t } = useTranslation('owner-portal');
  return [
    { header: t('plan.wbs'), cell: (r) => <bdi dir="ltr">{r.wbs}</bdi> },
    { header: t('plan.name'), cell: (r) => <NameCell row={r} folded={closed.has(r.id)} onToggle={toggle} /> },
    { header: t('plan.start'), cell: (r) => (r.start ? formatDate(r.start) : '—') },
    { header: t('plan.end'), cell: (r) => (r.end ? formatDate(r.end) : '—') },
    { header: t('plan.progress'), cell: (r) => <span className="inline-flex items-center gap-2"><ProgressBar value={r.progress} label={`${r.name} ${r.progress}%`} /><bdi dir="ltr">{r.progress}%</bdi></span> },
    { header: t('plan.status'), cell: (r) => (r.status ? <Badge tone={TONE[r.status]}>{t(`plan.statuses.${r.status}`)}</Badge> : '—') },
  ];
}

/** The plan as the manager shared it: figures on top, then a foldable tree or a time chart, with search and a status filter. */
export function PortalPlan({ token }: { token: string }) {
  const { t } = useTranslation('owner-portal');
  const plan = usePortalPlan(token);
  const rows = useMemo(() => plan.data?.rows ?? [], [plan.data]);
  const today = plan.data?.today ?? '';
  const [view, setView] = useViewMode<PlanView>('portal-plan', { modes: ['tree', 'timeline'], phoneDefault: 'tree' });
  const [filter, setFilter] = useState<PlanFilter>({ q: '', status: '' });
  const [folded, setFolded] = useState<Set<string> | null>(null);
  const closed = folded ?? foldedAtStart(rows);
  const toggle = (id: string) => setFolded((now) => { const next = new Set(now ?? closed); if (!next.delete(id)) next.add(id); return next; });
  const columns = usePlanColumns(closed, toggle);
  if (plan.isPending || plan.error) return <DataTable caption={t('plan.title')} columns={columns} rows={undefined} rowKey={(r) => r.id} isLoading={plan.isPending} error={plan.error} />;
  const shown = visibleRows(rows, closed, filter);
  const toolbar = <PlanToolbar rows={rows} view={view} setView={setView} filter={filter} setFilter={setFilter} setFolded={setFolded} />;
  return (
    <div>
      {rows.length > 0 && <PortalPlanSummary summary={summarize(rows, today)} />}
      {view === 'tree'
        ? <DataTable caption={t('plan.title')} toolbar={toolbar} columns={columns} rows={shown} rowKey={(r) => r.id} empty={<EmptyState icon={ListTree} title={rows.length ? t('plan.noMatch') : t('plan.empty')} />} />
        : <><ListToolbarPanel>{toolbar}</ListToolbarPanel><PortalPlanTimeline rows={shown} today={today} /></>}
    </div>
  );
}
