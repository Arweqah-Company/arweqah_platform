import type { ProjectDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { ProjectDetailsCard } from './project-details-card';

/** The inner tabs of the project settings in the artifact's order; only the built ones are listed. */
export const SETTINGS_TABS = [
  { id: 'team', labelKey: 'settings.tab.team', built: false },
  { id: 'stages', labelKey: 'settings.tab.stages', built: false },
  { id: 'invoice', labelKey: 'settings.tab.invoice', built: false },
  { id: 'owner', labelKey: 'settings.tab.owner', built: false },
  { id: 'log', labelKey: 'settings.tab.log', built: false },
  { id: 'deleted', labelKey: 'settings.tab.deleted', built: false },
  { id: 'details', labelKey: 'settings.tab.details', built: true },
] as const;

/** The settings of a project: a second underlined row, then the chosen part. */
export function ProjectSettings({ project }: { project: ProjectDto }) {
  const { t } = useTranslation('projects');
  const [params, setParams] = useSearchParams();
  const tabs = SETTINGS_TABS.filter((x) => x.built);
  const current = tabs.find((x) => x.id === params.get('tab'))?.id ?? 'details';
  return (
    <div className="flex flex-col gap-4">
      <div role="tablist" aria-label={t('settings.title')} className="flex gap-1 overflow-x-auto border-b border-neutral-200">
        {tabs.map((x) => (
          <button key={x.id} type="button" role="tab" aria-selected={current === x.id} data-tour={`settings-tab:${x.id}`} onClick={() => setParams({ tab: x.id })} className={`whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium ${current === x.id ? 'border-link font-bold text-link' : 'border-transparent text-muted hover:text-fg'}`}>
            {t(x.labelKey)}
          </button>
        ))}
      </div>
      {current === 'details' && <ProjectDetailsCard project={project} />}
    </div>
  );
}
