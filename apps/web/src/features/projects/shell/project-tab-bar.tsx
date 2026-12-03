import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router';
import { usePermissions } from '@/core/permissions/can';
import { PROJECT_TABS } from './project-tabs';

/** The tab bar of a project: an underlined row that scrolls sideways on a phone. A section shows only when it is built, the person may read it and (for the hideable ones) it is not hidden for this project. */
export function ProjectTabBar({ projectId, hidden }: { projectId: string; hidden: ReadonlySet<string> }) {
  const { t } = useTranslation('projects');
  const { can } = usePermissions();
  const tabs = PROJECT_TABS.filter((x) => x.built && (!x.permission || can(x.permission)) && (x.fixed || !hidden.has(x.id)));
  return (
    <nav aria-label={t('shell.tabsLabel')} className="flex gap-1 overflow-x-auto border-b border-neutral-200">
      {tabs.map((x) => (
        <NavLink key={x.id} to={`/projects/${projectId}/${x.id}`} data-tour={`project-tab:${x.id}`} className={({ isActive }) => `whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium ${isActive ? 'border-link font-bold text-link' : 'border-transparent text-muted hover:text-fg'}`}>
          {t(x.labelKey)}
        </NavLink>
      ))}
    </nav>
  );
}
