import type { ProjectDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { Alert } from '@/shared/ui';
import { useOverviewDetails } from '../../overview-api';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';
import { OverviewAboutCard } from './overview-about-card';
import { OverviewDeliverablesCard } from './overview-deliverables-card';
import { OverviewFinanceCard } from './overview-finance-card';
import { OverviewIdentityCard } from './overview-identity-card';
import { OverviewPeopleCard, OverviewTeamCard } from './overview-people-cards';
import { OverviewTargetsCard } from './overview-targets-card';

/** The «About the project and its details» tab: identity, the free text, value and money, targets, main deliverables, our team and the owner party's stakeholders. */
export function OverviewDetails({ project }: { project: ProjectDto }) {
  const { t } = useTranslation('projects');
  const { can } = useProjectKeys(project.id);
  const details = useOverviewDetails(project.id, can(PROJECT_KEYS.overviewDetails));
  if (details.error) return <Alert tone="danger">{t('overview.loadError')}</Alert>;
  if (!details.data) return <div role="status" className="h-24 animate-pulse rounded-3xl bg-neutral-50" aria-label={t('overview.tab.details')} />;
  const d = details.data;
  return (
    <div className="flex flex-col gap-4">
      <OverviewIdentityCard project={project} months={d.months} onSettings={`/projects/${project.id}/settings?tab=details`} />
      <OverviewAboutCard projectId={project.id} about={d.about ?? null} canEdit={can(PROJECT_KEYS.overviewEditSummary)} />
      {d.finance && <OverviewFinanceCard projectId={project.id} finance={d.finance} />}
      <OverviewTargetsCard projectId={project.id} detailed />
      {d.deliverables && <OverviewDeliverablesCard projectId={project.id} rows={d.deliverables} />}
      {d.team && <OverviewTeamCard projectId={project.id} members={d.team} />}
      {d.stakeholders && <OverviewPeopleCard projectId={project.id} people={d.stakeholders} />}
    </div>
  );
}
