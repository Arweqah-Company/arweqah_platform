import type { ProjectCostsDto } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '@/shared/lib/error-message';
import { Alert, Tabs, type TabItem } from '@/shared/ui';
import { useProjectCosts } from '../../api';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';
import { BudgetTab } from './budget-tab';
import { CostsCards } from './costs-cards';
import { MonthsTab } from './months-tab';
import { StatsTab } from './stats-tab';

type Sub = 'budget' | 'stats' | 'months';

function Panel({ projectId, sub, canBudget, data }: { projectId: string; sub: Sub; canBudget: boolean; data: ProjectCostsDto | undefined }) {
  if (sub === 'stats') return <StatsTab projectId={projectId} />;
  if (sub === 'months') return <MonthsTab projectId={projectId} />;
  return canBudget && data ? <BudgetTab projectId={projectId} data={data} /> : null;
}

/** The «Costs and spending» section: the six figures, then «Budget» (lines on the deliverables), «Spending items» (statistics by the catalog) and «By month». */
export function CostsTab({ projectId }: { projectId: string }) {
  const { t } = useTranslation('projects');
  const { can, ready } = useProjectKeys(projectId);
  const canBudget = can(PROJECT_KEYS.costBudget);
  const query = useProjectCosts(projectId);
  const [chosen, setSub] = useState<Sub | null>(null);
  const sub = chosen ?? (canBudget ? 'budget' : 'stats');
  const tabs: TabItem<Sub>[] = [...(canBudget ? [{ id: 'budget' as const, label: t('costs.tab.budget'), tour: 'project-costs-budget' }] : []), { id: 'stats', label: t('costs.tab.stats') }, { id: 'months', label: t('costs.tab.months') }];
  return (
    <section aria-label={t('shell.tab.costs')} className="flex flex-col gap-4" data-tour="project-costs">
      {canBudget && query.data && <CostsCards figures={query.data.figures} />}
      {canBudget && query.error && <Alert tone="danger">{errorMessage(t, query.error)}</Alert>}
      <div>
        <Tabs tabs={tabs} value={sub} label={t('shell.tab.costs')} onChange={setSub} />
        {ready && <Panel projectId={projectId} sub={sub} canBudget={canBudget} data={query.data} />}
      </div>
    </section>
  );
}
