import type { PlanDto } from '@arweqah-platform/shared';
import { GanttChart } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMe } from '@/core/auth/session';
import { errorMessage } from '@/shared/lib/error-message';
import { Pencil } from 'lucide-react';
import { toast } from 'sonner';
import { formatDateTime } from '@/shared/lib/format-date';
import { Alert, Badge, Button, EmptyState, SearchInput, Tabs } from '@/shared/ui';
import { usePlan, usePlanDraft, usePlanSaves, useProject } from '../../api';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';
import { toEditRowsFrom } from './edit/edit-rows';
import { PlanEditing } from './edit/plan-editing';
import type { EditRow } from './edit/plan-edit';
import { PlanColumnsDialog } from './plan-columns-dialog';
import { usePlanColumns } from './plan-columns';
import { PlanStatsBar } from './plan-stats';
import { PlanTable } from './plan-table';
import { PlanGantt, criticalFacts } from './gantt/plan-gantt';
import { SHOW_UNTIL_LEVEL } from './gantt/gantt-options';
import { BaselineActions } from './baseline-bar';
import { ViewRibbon, type ViewState } from './view-ribbon';
import { filterRows, hiddenByCollapse, planStats, PLAN_VIEWS, type PlanView } from './plan-view';

/** The «Plan» tab: the figures bar, the view tabs and search, and the plan table. Release 2 builds it step by step; this step shows the published plan and updates progress. */
export function PlanTab({ projectId }: { projectId: string }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const plan = usePlan(projectId, true);
  if (plan.error) return <Alert tone="danger">{errorMessage(tc, plan.error)}</Alert>;
  if (!plan.data) return <div role="status" className="h-40 animate-pulse rounded-3xl bg-neutral-50" aria-label={t('shell.tab.plan')} />;
  return <PlanContent projectId={projectId} plan={plan.data} />;
}

function PlanContent({ projectId, plan }: { projectId: string; plan: PlanDto }) {
  const { t } = useTranslation('projects');
  const { can } = useProjectKeys(projectId);
  const me = useMe().data?.id ?? '';
  const project = useProject(projectId);
  const [view, setView] = useState<PlanView>('all');
  const [term, setTerm] = useState('');
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const columns = usePlanColumns();
  const [choosing, setChoosing] = useState(false);
  const [look, setLook] = useState<ViewState>({ layout: 'table', scale: 'week', showCritical: false, showBaseline: true, colorBy: 'status', highlight: 'none', showUntil: 'all' });
  const [todayTick, setTodayTick] = useState(0);
  const shown = filterRows(plan.rows, { view, term, me, today: plan.today }).filter((r) => r.level <= SHOW_UNTIL_LEVEL[look.showUntil]);
  const hidden = term.trim() ? new Set<string>() : hiddenByCollapse(shown, collapsed);
  const rows = shown.filter((r) => !hidden.has(r.id));
  const criticalCount = useMemo(() => [...criticalFacts(plan.rows).floats.values()].filter((f) => f.critical).length, [plan.rows]);
  const toggle = (id: string) => setCollapsed((s) => { const next = new Set(s); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  const [editing, setEditing] = useState<EditRow[] | null>(null);
  if (editing) return <PlanEditing projectId={projectId} plan={plan} start={editing} onClose={() => setEditing(null)} />;
  const bar = <PlanTopBar projectId={projectId} plan={plan} onEdit={setEditing} />;
  if (plan.rows.length === 0) return <div className="flex flex-col gap-4">{bar}<EmptyState icon={GanttChart} title={t('plan.empty')} /></div>;
  return (
    <section aria-label={t('shell.tab.plan')} className="flex flex-col gap-4">
      {bar}
      <PlanStatsBar stats={planStats(plan.rows, project.data?.endDate ?? null, plan.today)} projectEnd={project.data?.endDate ?? null} critical={criticalCount} />
      <ViewRibbon state={look} onChange={(patch) => setLook((s) => ({ ...s, ...patch }))} baseline={can(PROJECT_KEYS.planSave) || plan.baselineState !== 'none' ? <BaselineActions projectId={projectId} state={plan.baselineState} canSave={can(PROJECT_KEYS.planSave)} /> : null} can={{ gantt: can(PROJECT_KEYS.planViewGantt), columns: can(PROJECT_KEYS.planColumns), import: false, export: false }} actions={{ today: () => setTodayTick((n) => n + 1), expand: () => setCollapsed(new Set()), collapse: () => setCollapsed(new Set(plan.rows.filter((r) => !r.leaf).map((r) => r.id))), columns: () => setChoosing(true), import: () => undefined, export: () => undefined }} />
      <PlanToolbar view={view} onView={setView} term={term} onTerm={setTerm} />
      {look.layout === 'table'
        ? <PlanTable projectId={projectId} rows={rows} collapsed={collapsed} onToggle={toggle} canUpdateProgress={can(PROJECT_KEYS.planEditProgress)} visible={columns.visible} />
        : <PlanGantt projectId={projectId} rows={rows} all={plan.rows} today={plan.today} me={me} layout={look.layout} scale={look.scale} colorBy={look.colorBy} highlight={look.highlight} showCritical={look.showCritical} showBaseline={look.showBaseline} dataDate={plan.dataDate} collapsed={collapsed} onToggle={toggle} canUpdateProgress={can(PROJECT_KEYS.planEditProgress)} todayTick={todayTick} />}
      <PlanColumnsDialog open={choosing} visible={columns.visible} onChange={columns.set} onReset={columns.reset} onClose={() => setChoosing(false)} />
    </section>
  );
}

/** Over the plan: the saved draft (when there is one) with «continue» and «delete», and «Edit the plan» for whoever holds the key. */
function PlanTopBar({ projectId, plan, onEdit }: { projectId: string; plan: PlanDto; onEdit: (rows: EditRow[]) => void }) {
  const { t } = useTranslation('projects');
  const { can } = useProjectKeys(projectId);
  const draft = usePlanDraft(projectId, can(PROJECT_KEYS.planSaveDraft));
  const saves = usePlanSaves(projectId);
  const removeDraft = async () => {
    await saves.deleteDraft.mutateAsync();
    toast.success(t('plan.edit.draftDeleted'));
  };
  const saved = draft.data;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <span className="flex flex-wrap items-center gap-2">
        {saved && (
          <>
            <Badge tone="warning">{t('plan.edit.draftBadge', { at: formatDateTime(saved.savedAt) })}</Badge>
            <Button size="sm" variant="secondary" onClick={() => onEdit(toEditRowsFrom(saved))}>{t('plan.edit.continueDraft')}</Button>
            <Button size="sm" variant="ghost" onClick={removeDraft}>{t('plan.edit.deleteDraft')}</Button>
          </>
        )}
      </span>
      {can(PROJECT_KEYS.planEdit) && <Button onClick={() => onEdit(toEditRowsFrom(plan))}><Pencil className="size-4" aria-hidden />{t('plan.edit.enter')}</Button>}
    </div>
  );
}

interface ToolbarProps {
  view: PlanView;
  onView: (v: PlanView) => void;
  term: string;
  onTerm: (v: string) => void;
}

/** The view tabs and the search over the plan. */
function PlanToolbar({ view, onView, term, onTerm }: ToolbarProps) {
  const { t } = useTranslation('projects');
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Tabs label={t('plan.views.label')} value={view} onChange={onView} tabs={PLAN_VIEWS.map((v) => ({ id: v, label: t(`plan.views.${v}`) }))} />
      <SearchInput aria-label={t('plan.search')} placeholder={t('plan.search')} value={term} onChange={(e) => onTerm(e.target.value)} />
    </div>
  );
}
