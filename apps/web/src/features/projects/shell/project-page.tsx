import type { ProjectDto } from '@arweqah-platform/shared';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useParams } from 'react-router';
import { Alert, Breadcrumb } from '@/shared/ui';
import { useProject } from '../api';
import { ProjectHero } from './project-hero';
import { FilesTab } from './files/files-tab';
import { PlanTab } from './plan/plan-tab';
import { OverviewTab } from './overview/overview-tab';
import { PaymentsTab } from './payments/payments-tab';
import { CostsTab } from './costs/costs-tab';
import { RecordsTab } from './records/records-tab';
import { ChatTab } from './chat/chat-tab';
import { ReportsTab } from './reports/reports-tab';
import { TargetsTab } from './targets/targets-tab';
import { RequestsTab } from './requests/requests-tab';
import { StakeholdersTab } from './stakeholders/stakeholders-tab';
import { ProjectSettings } from './project-settings';
import { TasksTab } from './tasks-tab';
import { ProjectTabBar, useVisibleTabs } from './project-tab-bar';
import { DEFAULT_TAB, PROJECT_TABS, type ProjectTab } from './project-tabs';

/** A project's page: the hero, the tab bar and the chosen section. Overview stays empty until its release; unbuilt sections are not listed and a direct link to one goes to Overview. */
export function ProjectPage() {
  const { t } = useTranslation('projects');
  const { id = '', tab = DEFAULT_TAB } = useParams();
  const project = useProject(id);
  const tabs = useVisibleTabs(id, new Set(project.data?.hiddenSections ?? []));
  if (!PROJECT_TABS.some((x) => x.id === tab && x.built)) return <Navigate to={`/projects/${id}/${DEFAULT_TAB}`} replace />;
  if (project.error) return <Alert tone="danger">{t('shell.notFound')}</Alert>;
  if (!project.data || !tabs) return <div role="status" className="h-40 animate-pulse rounded-3xl bg-neutral-50" aria-label={t('shell.open')} />;
  return <ProjectView project={project.data} tabs={tabs} tab={tab} />;
}

/** The hero, the breadcrumb, the tab bar and the chosen section; a tab the person may not see sends them to the first one they may. */
function ProjectView({ project, tabs, tab }: { project: ProjectDto; tabs: ProjectTab[]; tab: string }) {
  const { t } = useTranslation('projects');
  const current = tabs.find((x) => x.id === tab);
  if (!current && tabs[0]) return <Navigate to={`/projects/${project.id}/${tabs[0].id}`} replace />;
  return (
    <div className="flex flex-col gap-4">
      <Breadcrumb current={project.name} />
      <ProjectHero project={project} />
      {tabs.length === 0 ? <Alert tone="info">{t('shell.noSection')}</Alert> : <ProjectTabBar projectId={project.id} tabs={tabs} />}
      {current && <ProjectSection tab={current.id} project={project} />}
    </div>
  );
}

const SECTIONS: Record<string, (p: ProjectDto) => ReactNode> = {
  overview: (p) => <OverviewTab project={p} />,
  plan: (p) => <PlanTab projectId={p.id} />,
  tasks: (p) => <TasksTab projectId={p.id} />,
  requests: (p) => <RequestsTab projectId={p.id} />,
  payments: (p) => <PaymentsTab projectId={p.id} />,
  costs: (p) => <CostsTab projectId={p.id} />,
  records: (p) => <RecordsTab projectId={p.id} />,
  reports: (p) => <ReportsTab projectId={p.id} />,
  chat: (p) => <ChatTab projectId={p.id} />,
  targets: (p) => <TargetsTab projectId={p.id} />,
  files: (p) => <FilesTab projectId={p.id} />,
  stake: (p) => <StakeholdersTab projectId={p.id} />,
  settings: (p) => <ProjectSettings project={p} />,
};

/** The section the route names. */
function ProjectSection({ tab, project }: { tab: string; project: ProjectDto }) {
  return <>{SECTIONS[tab]?.(project)}</>;
}
