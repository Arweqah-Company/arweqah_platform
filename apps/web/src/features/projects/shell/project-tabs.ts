import { CorePermission, type CorePermissionKey } from '@arweqah-platform/shared';

/** The thirteen sections of a project in the artifact's order. `built` is false for a section a later release builds, and for meeting and stakeholder records (built in the next stage): an unbuilt section is not listed in the tab bar. */
export interface ProjectTab {
  id: string;
  labelKey: string;
  built: boolean;
  /** The platform key that lets a person read the page («view» = read only); the settings page has none. */
  permission?: CorePermissionKey;
  /** Overview and settings are always shown; the rest can be hidden for one project. */
  fixed?: boolean;
  /** The team key (`projects.<section>.view`) that lets a team member see the section; a person with no role in the project falls back to the platform key above. */
  roleKey?: string;
}

export const PROJECT_TABS: ProjectTab[] = [
  { id: 'overview', roleKey: 'projects.overview.view', labelKey: 'shell.tab.overview', built: true, permission: CorePermission.ProjectsOverviewView, fixed: true },
  { id: 'plan', roleKey: 'projects.plan.view', labelKey: 'shell.tab.plan', built: true, permission: CorePermission.ProjectsPlanView },
  { id: 'tasks', roleKey: 'projects.tasks.view', labelKey: 'shell.tab.tasks', built: true, permission: CorePermission.ProjectsTasksView },
  { id: 'requests', roleKey: 'projects.requests.view', labelKey: 'shell.tab.requests', built: true, permission: CorePermission.ProjectsRequestsView },
  { id: 'records', roleKey: 'projects.records.view', labelKey: 'shell.tab.records', built: true, permission: CorePermission.ProjectsRecordsView },
  { id: 'targets', roleKey: 'projects.targets.view', labelKey: 'shell.tab.targets', built: true, permission: CorePermission.ProjectsTargetsView },
  { id: 'files', roleKey: 'projects.files.view', labelKey: 'shell.tab.files', built: true, permission: CorePermission.ProjectsFilesView },
  { id: 'payments', roleKey: 'projects.payments.view', labelKey: 'shell.tab.payments', built: true, permission: CorePermission.ProjectsPaymentsView },
  { id: 'costs', roleKey: 'projects.costs.view', labelKey: 'shell.tab.costs', built: true, permission: CorePermission.ProjectsCostsView },
  { id: 'reports', roleKey: 'projects.reports.view', labelKey: 'shell.tab.reports', built: true, permission: CorePermission.ProjectsReportsView },
  { id: 'chat', roleKey: 'projects.chat.view', labelKey: 'shell.tab.chat', built: true, permission: CorePermission.ProjectsChatView },
  { id: 'stake', roleKey: 'projects.stake.view', labelKey: 'shell.tab.stake', built: true, permission: CorePermission.ProjectsStakeholdersView },
  { id: 'settings', roleKey: 'projects.psettings.view', labelKey: 'shell.tab.settings', built: true, fixed: true },
];

export const DEFAULT_TAB = 'overview';
