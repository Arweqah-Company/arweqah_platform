import { useTranslation } from 'react-i18next';
import { Navigate, useParams } from 'react-router';
import { Alert } from '@/shared/ui';
import { useProject } from '../api';
import { ProjectHero } from './project-hero';
import { FilesTab } from './files/files-tab';
import { PlanTab } from './plan/plan-tab';
import { OverviewTab } from './overview/overview-tab';
import { StakeholdersTab } from './stakeholders/stakeholders-tab';
import { ProjectSettings } from './project-settings';
import { ProjectTabBar } from './project-tab-bar';
import { DEFAULT_TAB, PROJECT_TABS } from './project-tabs';

/** A project's page: the hero, the tab bar and the chosen section. Overview stays empty until its release; unbuilt sections are not listed and a direct link to one goes to Overview. */
export function ProjectPage() {
  const { t } = useTranslation('projects');
  const { id, tab = DEFAULT_TAB } = useParams();
  const project = useProject(id);
  if (!PROJECT_TABS.some((x) => x.id === tab && x.built)) return <Navigate to={`/projects/${id}/${DEFAULT_TAB}`} replace />;
  if (project.error) return <Alert tone="danger">{t('shell.notFound')}</Alert>;
  if (!project.data) return <div role="status" className="h-40 animate-pulse rounded-3xl bg-neutral-50" aria-label={t('shell.open')} />;
  return (
    <div className="flex flex-col gap-4">
      <ProjectHero project={project.data} />
      <ProjectTabBar projectId={project.data.id} hidden={new Set(project.data.hiddenSections)} />
      {tab === 'overview' && <OverviewTab projectId={project.data.id} />}
      {tab === 'plan' && <PlanTab projectId={project.data.id} />}
      {tab === 'files' && <FilesTab projectId={project.data.id} />}
      {tab === 'stake' && <StakeholdersTab projectId={project.data.id} />}
      {tab === 'settings' && <ProjectSettings project={project.data} />}
    </div>
  );
}
