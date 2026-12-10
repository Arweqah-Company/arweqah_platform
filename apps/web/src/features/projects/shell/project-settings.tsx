import type { ProjectDto } from '@arweqah-platform/shared';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { Alert, Tabs } from '@/shared/ui';
import { BillingTab } from './billing/billing-tab';
import { CorrectionsTab } from './corrections/corrections-tab';
import { DeletedTab } from './deleted/deleted-tab';
import { PlanLevelCard } from './details/plan-level-card';
import { SectionsCard } from './details/sections-card';
import { LogTab } from './log/log-tab';
import { OwnerTab } from './owner/owner-tab';
import { useProjectKeys } from './project-access';
import { ProjectDetailsCard } from './project-details-card';
import { PROJECT_KEYS } from './project-keys';
import { StagesTab } from './stages/stages-tab';
import { TeamTab } from './team/team-tab';

/** The inner tabs of the project settings in the artifact's order. `key` is the team key that shows the tab; `built` is false for a tab a later part of the release builds. */
export const SETTINGS_TABS = [
  { id: 'team', labelKey: 'settings.tab.team', built: true, key: PROJECT_KEYS.tabTeam },
  { id: 'stages', labelKey: 'settings.tab.stages', built: true, key: PROJECT_KEYS.tabStages },
  { id: 'invoice', labelKey: 'settings.tab.invoice', built: true, key: PROJECT_KEYS.invoicePath },
  { id: 'owner', labelKey: 'settings.tab.owner', built: true, key: PROJECT_KEYS.tabClient },
  { id: 'log', labelKey: 'settings.tab.log', built: true, key: PROJECT_KEYS.tabLog },
  { id: 'corrections', labelKey: 'settings.tab.corrections', built: true, key: PROJECT_KEYS.tabCorrections },
  { id: 'deleted', labelKey: 'settings.tab.deleted', built: true, key: PROJECT_KEYS.tabDeleted },
  { id: 'details', labelKey: 'settings.tab.details', built: true, key: PROJECT_KEYS.tabDetails },
] as const;

/** The settings of a project: a row of the same pill tabs as the other tabs of a project (only the tabs the person's team role shows), then the chosen part. */
export function ProjectSettings({ project }: { project: ProjectDto }) {
  const { t } = useTranslation('projects');
  const { can, ready } = useProjectKeys(project.id);
  const [params, setParams] = useSearchParams();
  const tabs = SETTINGS_TABS.filter((x) => x.built && can(x.key));
  const current = tabs.find((x) => x.id === params.get('tab'))?.id ?? tabs[0]?.id;
  if (!ready) return <div role="status" className="h-24 animate-pulse rounded-3xl bg-neutral-50" aria-label={t('settings.title')} />;
  if (!current) return <Alert tone="info">{t('noSettingsAccess')}</Alert>;
  return (
    <div>
      <Tabs tabs={tabs.map((x) => ({ id: x.id, label: t(x.labelKey), tour: `settings-tab:${x.id}` }))} value={current} label={t('settings.title')} onChange={(id) => setParams({ tab: id })} />
      <SettingsPart id={current} project={project} />
    </div>
  );
}

/** The part of the settings the chosen tab shows. */
function SettingsPart({ id, project }: { id: (typeof SETTINGS_TABS)[number]['id']; project: ProjectDto }) {
  const parts: Record<typeof id, ReactNode> = {
    team: <TeamTab projectId={project.id} />,
    stages: <StagesTab projectId={project.id} />,
    invoice: <BillingTab projectId={project.id} />,
    owner: <OwnerTab projectId={project.id} />,
    log: <LogTab projectId={project.id} />,
    corrections: <CorrectionsTab projectId={project.id} />,
    deleted: <DeletedTab projectId={project.id} />,
    details: <div className="flex flex-col gap-4"><ProjectDetailsCard project={project} /><PlanLevelCard project={project} /><SectionsCard project={project} /></div>,
  };
  return <>{parts[id]}</>;
}
