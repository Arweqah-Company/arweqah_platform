import type { PlanDto } from '@arweqah-platform/shared';
import { GanttChart } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMe } from '@/core/auth/session';
import { errorMessage } from '@/shared/lib/error-message';
import { Pencil, Upload } from 'lucide-react';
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
import { TRACK_COLUMNS, usePlanColumns, type PlanColumn } from './plan-columns';
import { BaselineBand, NegativeFloatAlert, PlanLegend, StatusBand, usedTones } from './plan-bands';
import { PlanStatsBar } from './plan-stats';
import { PlanTable } from './plan-table';
import { PlanGantt } from './gantt/plan-gantt';
import { usePlanBrowse } from './use-plan-browse';
import { PlanExportDialog, PlanImportDialog } from './files/plan-files-dialogs';
import { BaselineActions } from './baseline-bar';
import { ViewRibbon } from './view-ribbon';
import { planStats, PLAN_VIEWS, type PlanView } from './plan-view';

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
  const me = useMe().data?.id ?? '';
  const [editing, setEditing] = useState<EditRow[] | null>(null);
  const [files, setFiles] = useState<'import' | 'export' | null>(null);
  const [choosing, setChoosing] = useState(false);
  const columns = usePlanColumns();
  const project = useProject(projectId);
  if (editing) return <PlanEditing projectId={projectId} plan={plan} start={editing} onClose={() => setEditing(null)} />;
  const dialogs = (
    <>
      <PlanExportDialog open={files === 'export'} plan={plan} title={project.data?.name ?? ''} onClose={() => setFiles(null)} />
      <PlanImportDialog open={files === 'import'} plan={plan} onClose={() => setFiles(null)} onOpen={setEditing} />
      <PlanColumnsDialog open={choosing} visible={columns.visible} onChange={columns.set} onReset={columns.reset} onClose={() => setChoosing(false)} />
    </>
  );
  const bar = <PlanTopBar projectId={projectId} plan={plan} onEdit={setEditing} onImport={() => setFiles('import')} />;
  if (plan.rows.length === 0) return <div className="flex flex-col gap-4" data-tour="project-plan">{bar}<EmptyState icon={GanttChart} title={t('plan.empty')} />{dialogs}</div>;
  return (
    <section aria-label={t('shell.tab.plan')} className="flex flex-col gap-4" data-tour="project-plan">
      {bar}
      <PlanBrowser projectId={projectId} plan={plan} me={me} columns={columns.visible} projectEnd={project.data?.endDate ?? null} on={{ columns: () => setChoosing(true), import: () => setFiles('import'), export: () => setFiles('export') }} />
      {dialogs}
    </section>
  );
}

interface BrowserProps {
  projectId: string;
  plan: PlanDto;
  me: string;
  columns: ReadonlySet<PlanColumn>;
  projectEnd: string | null;
  on: { columns: () => void; import: () => void; export: () => void };
}

/** The figures, the ribbon, the view tabs with search, and the table or the chart. */
function PlanBrowser({ projectId, plan, me, columns, projectEnd, on }: BrowserProps) {
  const { can } = useProjectKeys(projectId);
  const { t } = useTranslation('projects');
  const [todayTick, setTodayTick] = useState(0);
  const b = usePlanBrowse(plan, me);
  const update = can(PROJECT_KEYS.planEditProgress);
  const stats = planStats(plan.rows, projectEnd, plan.today);
  const go = (id: string) => {
    b.setView('all');
    b.expandAll();
    setTimeout(() => document.getElementById(`plan-row-${id}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 50);
  };
  return (
    <>
      <PlanStatsBar stats={stats} projectEnd={projectEnd} critical={b.criticalCount} />
      <NegativeFloatAlert rows={plan.rows} floats={b.floats} onGo={go} />
      <StatusBand plan={plan} stats={stats} critical={b.criticalCount} />
      <BaselineBand projectId={projectId} plan={plan} canSave={can(PROJECT_KEYS.planSave)} />
      <ViewRibbon state={b.look} onChange={b.setLook} baseline={can(PROJECT_KEYS.planSave) || plan.baselineState !== 'none' ? <BaselineActions projectId={projectId} state={plan.baselineState} canSave={can(PROJECT_KEYS.planSave)} /> : null} can={{ gantt: can(PROJECT_KEYS.planViewGantt), columns: can(PROJECT_KEYS.planColumns), import: can(PROJECT_KEYS.planImport) && can(PROJECT_KEYS.planEdit), export: can(PROJECT_KEYS.planExport) }} actions={{ today: () => setTodayTick((n) => n + 1), expand: b.expandAll, collapse: b.collapseAll, ...on }} />
      <PlanToolbar view={b.view} onView={b.setView} term={b.term} onTerm={b.setTerm} />
      {b.look.layout === 'table'
        ? <PlanTable projectId={projectId} rows={b.rows} collapsed={b.collapsed} onToggle={b.toggle} canUpdateProgress={update} visible={b.look.chart === 'track' ? new Set([...columns, ...TRACK_COLUMNS]) : columns} floats={b.floats} showCritical={b.look.showCritical} />
        : <PlanGantt projectId={projectId} rows={b.rows} all={plan.rows} today={plan.today} me={me} layout={b.look.layout} scale={b.look.scale} colorBy={b.look.colorBy} highlight={b.look.highlight} showCritical={b.look.showCritical} showBaseline={b.look.showBaseline} chart={b.look.chart} dataDate={plan.dataDate} calendar={plan.calendar} collapsed={b.collapsed} onToggle={b.toggle} canUpdateProgress={update} todayTick={todayTick} />}
      <PlanLegend tones={b.look.colorBy === 'plan' ? usedTones(plan.rows, plan.toneNames, (tone) => t(`plan.tone.${tone}`)) : []} />
    </>
  );
}

/** Over the plan: the saved draft (when there is one) with «continue» and «delete», and «Edit the plan» for whoever holds the key. */
function PlanTopBar({ projectId, plan, onEdit, onImport }: { projectId: string; plan: PlanDto; onEdit: (rows: EditRow[]) => void; onImport: () => void }) {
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
      <span className="flex flex-wrap items-center gap-2">
        {plan.rows.length === 0 && can(PROJECT_KEYS.planImport) && can(PROJECT_KEYS.planEdit) && <Button variant="secondary" onClick={onImport}><Upload className="size-4" aria-hidden />{t('plan.ribbon.import')}</Button>}
        {can(PROJECT_KEYS.planEdit) && <Button onClick={() => onEdit(toEditRowsFrom(plan))}><Pencil className="size-4" aria-hidden />{t('plan.edit.enter')}</Button>}
      </span>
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
