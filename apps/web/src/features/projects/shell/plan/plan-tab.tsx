import type { PlanDto } from '@arweqah-platform/shared';
import { GanttChart } from 'lucide-react';
import { useState } from 'react';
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
  const shown = filterRows(plan.rows, { view, term, me, today: plan.today });
  const hidden = term.trim() ? new Set<string>() : hiddenByCollapse(shown, collapsed);
  const rows = shown.filter((r) => !hidden.has(r.id));
  const toggle = (id: string) => setCollapsed((s) => { const next = new Set(s); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  const [editing, setEditing] = useState<EditRow[] | null>(null);
  if (editing) return <PlanEditing projectId={projectId} plan={plan} start={editing} onClose={() => setEditing(null)} />;
  const bar = <PlanTopBar projectId={projectId} plan={plan} onEdit={setEditing} />;
  if (plan.rows.length === 0) return <div className="flex flex-col gap-4">{bar}<EmptyState icon={GanttChart} title={t('plan.empty')} /></div>;
  return (
    <section aria-label={t('shell.tab.plan')} className="flex flex-col gap-4">
      {bar}
      <PlanStatsBar stats={planStats(plan.rows, project.data?.endDate ?? null, plan.today)} projectEnd={project.data?.endDate ?? null} />
      <PlanToolbar view={view} onView={setView} term={term} onTerm={setTerm} canColumns={can(PROJECT_KEYS.planColumns)} onColumns={() => setChoosing(true)} onExpand={() => setCollapsed(new Set())} onCollapse={() => setCollapsed(new Set(plan.rows.filter((r) => !r.leaf).map((r) => r.id)))} />
      <PlanTable projectId={projectId} rows={rows} collapsed={collapsed} onToggle={toggle} canUpdateProgress={can(PROJECT_KEYS.planEditProgress)} visible={columns.visible} />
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
  canColumns: boolean;
  onColumns: () => void;
  onExpand: () => void;
  onCollapse: () => void;
}

/** The view tabs, the search, «Plan columns» (with its key), and expand / collapse all. */
function PlanToolbar({ view, onView, term, onTerm, canColumns, onColumns, onExpand, onCollapse }: ToolbarProps) {
  const { t } = useTranslation('projects');
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Tabs label={t('plan.views.label')} value={view} onChange={onView} tabs={PLAN_VIEWS.map((v) => ({ id: v, label: t(`plan.views.${v}`) }))} />
      <div className="flex flex-wrap items-center gap-2">
        <SearchInput aria-label={t('plan.search')} placeholder={t('plan.search')} value={term} onChange={(e) => onTerm(e.target.value)} />
        {canColumns && <Button variant="secondary" size="sm" onClick={onColumns}>{t('plan.columns.button')}</Button>}
        <Button variant="secondary" size="sm" onClick={onExpand}>{t('plan.expandAll')}</Button>
        <Button variant="secondary" size="sm" onClick={onCollapse}>{t('plan.collapseAll')}</Button>
      </div>
    </div>
  );
}
