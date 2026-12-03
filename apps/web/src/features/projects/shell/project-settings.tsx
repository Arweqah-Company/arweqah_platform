import type { ProjectDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { Alert } from '@/shared/ui';
import { LogTab } from './log/log-tab';
import { useProjectKeys } from './project-access';
import { ProjectDetailsCard } from './project-details-card';
import { PROJECT_KEYS } from './project-keys';
import { StagesTab } from './stages/stages-tab';
import { TeamTab } from './team/team-tab';

/** The inner tabs of the project settings in the artifact's order. `key` is the team key that shows the tab; `built` is false for a tab a later part of the release builds. */
export const SETTINGS_TABS = [
  { id: 'team', labelKey: 'settings.tab.team', built: true, key: PROJECT_KEYS.tabTeam },
  { id: 'stages', labelKey: 'settings.tab.stages', built: true, key: PROJECT_KEYS.tabStages },
  { id: 'invoice', labelKey: 'settings.tab.invoice', built: false, key: PROJECT_KEYS.invoicePath },
  { id: 'owner', labelKey: 'settings.tab.owner', built: false, key: PROJECT_KEYS.tabClient },
  { id: 'log', labelKey: 'settings.tab.log', built: true, key: PROJECT_KEYS.tabLog },
  { id: 'deleted', labelKey: 'settings.tab.deleted', built: false, key: PROJECT_KEYS.tabDeleted },
  { id: 'details', labelKey: 'settings.tab.details', built: true, key: PROJECT_KEYS.tabDetails },
] as const;

/** The settings of a project: a second underlined row (only the tabs the person's team role shows), then the chosen part. */
export function ProjectSettings({ project }: { project: ProjectDto }) {
  const { t } = useTranslation('projects');
  const { can, ready } = useProjectKeys(project.id);
  const [params, setParams] = useSearchParams();
  const tabs = SETTINGS_TABS.filter((x) => x.built && can(x.key));
  const current = tabs.find((x) => x.id === params.get('tab'))?.id ?? tabs[0]?.id;
  if (!ready) return <div role="status" className="h-24 animate-pulse rounded-3xl bg-neutral-50" aria-label={t('settings.title')} />;
  if (!current) return <Alert tone="info">{t('noSettingsAccess')}</Alert>;
  return (
    <div className="flex flex-col gap-4">
      <div role="tablist" aria-label={t('settings.title')} className="flex gap-1 overflow-x-auto border-b border-neutral-200">
        {tabs.map((x) => (
          <button key={x.id} type="button" role="tab" aria-selected={current === x.id} data-tour={`settings-tab:${x.id}`} onClick={() => setParams({ tab: x.id })} className={`whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium ${current === x.id ? 'border-link font-bold text-link' : 'border-transparent text-muted hover:text-fg'}`}>
            {t(x.labelKey)}
          </button>
        ))}
      </div>
      {current === 'team' && <TeamTab projectId={project.id} />}
      {current === 'stages' && <StagesTab projectId={project.id} />}
      {current === 'log' && <LogTab projectId={project.id} />}
      {current === 'details' && <ProjectDetailsCard project={project} />}
    </div>
  );
}
