import type { ProjectDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { Alert, Tabs } from '@/shared/ui';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';
import { OverviewDetails } from './overview-details';
import { OverviewSummary } from './overview-summary';

type Part = 'summary' | 'about';
const SUMMARY_KEYS = ['projects.overview.view_stages', PROJECT_KEYS.overviewLate, 'projects.overview.view_next', 'projects.overview.view_last_report', 'projects.overview.view_documents', 'projects.targets.view'];

/** The project overview: two inner tabs, «Summary» (stages, late, waiting, next 30 days, latest report, main documents, targets) and «About the project and its details» (shown with its own key). */
export function OverviewTab({ project }: { project: ProjectDto }) {
  const { t } = useTranslation('projects');
  const { can, ready } = useProjectKeys(project.id);
  const [params, setParams] = useSearchParams();
  const hasAbout = can(PROJECT_KEYS.overviewDetails);
  if (ready && !hasAbout && !SUMMARY_KEYS.some(can)) return <Alert tone="info">{t('overview.noAccess')}</Alert>;
  const part: Part = params.get('part') === 'about' && hasAbout ? 'about' : 'summary';
  const tabs = [{ id: 'summary' as Part, label: t('overview.tab.summary'), tour: 'overview-tab:summary' }, { id: 'about' as Part, label: t('overview.tab.details'), tour: 'overview-tab:about' }];
  return (
    <div data-tour="project-overview-tabs">
      {hasAbout && <Tabs tabs={tabs} value={part} label={t('shell.tab.overview')} onChange={(id) => setParams(id === 'summary' ? {} : { part: id })} />}
      {part === 'summary' ? <OverviewSummary projectId={project.id} /> : <OverviewDetails project={project} />}
    </div>
  );
}
