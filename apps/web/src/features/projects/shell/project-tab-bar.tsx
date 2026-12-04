import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router';
import { usePermissions } from '@/core/permissions/can';
import { useProjectKeys } from './project-access';
import { PROJECT_TABS, type ProjectTab } from './project-tabs';

/** The tabs this person sees in this project: built, allowed and not hidden for the project. A team member sees what their role there lets them see; someone with no role in the project sees what the platform key allows (the settings have no platform key, so only the team sees them). `null` while the person's keys are still being read. */
export function useVisibleTabs(projectId: string, hidden: ReadonlySet<string>): ProjectTab[] | null {
  const { can } = usePermissions();
  const team = useProjectKeys(projectId);
  if (!team.ready) return null;
  const allowed = (x: ProjectTab) => (team.member ? !!x.roleKey && team.can(x.roleKey) : !!x.permission && can(x.permission));
  return PROJECT_TABS.filter((x) => x.built && allowed(x) && (x.fixed || !hidden.has(x.id)));
}

/** The tab bar of a project: an underlined row that scrolls sideways on a phone. */
export function ProjectTabBar({ projectId, tabs }: { projectId: string; tabs: ProjectTab[] }) {
  const { t } = useTranslation('projects');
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
