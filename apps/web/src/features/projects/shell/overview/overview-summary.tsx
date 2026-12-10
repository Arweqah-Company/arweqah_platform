import type { OverviewSummaryDto, ProjectStagesDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { Alert } from '@/shared/ui';
import { useProjectStages } from '../../api';
import { useOverviewSummary } from '../../overview-api';
import { useProjectKeys } from '../project-access';
import { OverviewDocumentsCard } from './overview-documents-card';
import { OverviewLateCard } from './overview-late-card';
import { OverviewReportCard } from './overview-report-card';
import { OverviewStagesCard } from './overview-stages-card';
import { OverviewTargetsCard } from './overview-targets-card';
import { OverviewUpcomingCard } from './overview-upcoming-card';
import { OverviewWaitingCard } from './overview-waiting-card';

const SKELETON = 'h-24 animate-pulse rounded-3xl bg-neutral-50';

/** The cards drawn from the summary answer, in the owner's order; a card the API left out is not drawn. */
function SummaryCards({ projectId, summary, stages }: { projectId: string; summary: OverviewSummaryDto; stages?: ProjectStagesDto }) {
  return (
    <>
      {summary.late && <OverviewLateCard projectId={projectId} items={summary.late} />}
      {stages && <OverviewWaitingCard projectId={projectId} data={stages} />}
      {summary.upcoming && <OverviewUpcomingCard projectId={projectId} items={summary.upcoming} />}
      {summary.lastReport !== undefined && <OverviewReportCard projectId={projectId} report={summary.lastReport} />}
      {summary.documents && <OverviewDocumentsCard projectId={projectId} documents={summary.documents} />}
    </>
  );
}

/** The «Summary» tab: stages, late, waiting, next 30 days, latest report, main documents, targets (each card only when the role's key shows it). */
export function OverviewSummary({ projectId }: { projectId: string }) {
  const { t } = useTranslation('projects');
  const { can, ready } = useProjectKeys(projectId);
  const stagesAllowed = can('projects.overview.view_stages');
  const stages = useProjectStages(projectId, stagesAllowed);
  const summary = useOverviewSummary(projectId, ready);
  if (!ready || summary.isPending) return <div role="status" className={SKELETON} aria-label={t('shell.tab.overview')} />;
  if (summary.error) return <Alert tone="danger">{t('overview.loadError')}</Alert>;
  return (
    <div className="flex flex-col gap-4">
      {stagesAllowed && (stages.data ? <OverviewStagesCard projectId={projectId} data={stages.data} /> : <div role="status" className={SKELETON} aria-label={t('stages.stagesTitle')} />)}
      <SummaryCards projectId={projectId} summary={summary.data} stages={stagesAllowed ? stages.data : undefined} />
      <OverviewTargetsCard projectId={projectId} />
    </div>
  );
}
