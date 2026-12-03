import type { PlanDto } from '@arweqah-platform/shared';
import { GanttChart } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMe } from '@/core/auth/session';
import { errorMessage } from '@/shared/lib/error-message';
import { Alert, Button, EmptyState, SearchInput, Tabs } from '@/shared/ui';
import { usePlan, useProject } from '../../api';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';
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
  const shown = filterRows(plan.rows, { view, term, me, today: plan.today });
  const hidden = term.trim() ? new Set<string>() : hiddenByCollapse(shown, collapsed);
  const rows = shown.filter((r) => !hidden.has(r.id));
  const toggle = (id: string) => setCollapsed((s) => { const next = new Set(s); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  if (plan.rows.length === 0) return <EmptyState icon={GanttChart} title={t('plan.empty')} />;
  return (
    <section aria-label={t('shell.tab.plan')} className="flex flex-col gap-4">
      <PlanStatsBar stats={planStats(plan.rows, project.data?.endDate ?? null, plan.today)} projectEnd={project.data?.endDate ?? null} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs label={t('plan.views.label')} value={view} onChange={setView} tabs={PLAN_VIEWS.map((v) => ({ id: v, label: t(`plan.views.${v}`) }))} />
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput aria-label={t('plan.search')} placeholder={t('plan.search')} value={term} onChange={(e) => setTerm(e.target.value)} />
          <Button variant="secondary" size="sm" onClick={() => setCollapsed(new Set())}>{t('plan.expandAll')}</Button>
          <Button variant="secondary" size="sm" onClick={() => setCollapsed(new Set(plan.rows.filter((r) => !r.leaf).map((r) => r.id)))}>{t('plan.collapseAll')}</Button>
        </div>
      </div>
      <PlanTable projectId={projectId} rows={rows} collapsed={collapsed} onToggle={toggle} canUpdateProgress={can(PROJECT_KEYS.planEditProgress)} />
    </section>
  );
}
