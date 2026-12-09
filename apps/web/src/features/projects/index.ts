import { CorePermission } from '@arweqah-platform/shared';
import { FileCheck, FolderKanban } from 'lucide-react';
import { PAGE_MAIN_TARGET, type FeatureModule } from '@/core/feature';
import { projectTabRoute } from './shell/project-tour-route';
import ar from './i18n/ar.json';
import en from './i18n/en.json';

export const projectsFeature: FeatureModule = {
  id: 'projects',
  routes: [
    { path: '/projects', lazy: () => import('./projects-page').then((m) => ({ Component: m.ProjectsPage })) },
    { path: '/projects/corrections', lazy: () => import('./corrections/corrections-page').then((m) => ({ Component: m.CorrectionsPage })) },
    { path: '/projects/:id/owner-preview', lazy: () => import('./shell/owner/owner-preview-page').then((m) => ({ Component: m.OwnerPreviewPage })) },
    { path: '/projects/:id', lazy: () => import('./shell/project-page').then((m) => ({ Component: m.ProjectPage })) },
    { path: '/projects/:id/:tab', lazy: () => import('./shell/project-page').then((m) => ({ Component: m.ProjectPage })) },
  ],
  nav: [
    { to: '/projects', labelKey: 'nav.projects', icon: FolderKanban, group: 'projects', rank: 1, end: true, permission: CorePermission.ProjectsView, pageKey: 'projects' },
    { to: '/projects/corrections', labelKey: 'nav.projectCorrections', icon: FileCheck, group: 'projects', rank: 9, permission: CorePermission.ProjectsCorrectionsView, pageKey: 'project-corrections' },
  ],
  tour: [
    { key: 'projects', target: PAGE_MAIN_TARGET, route: '/projects', placement: 'auto', can: [{ id: 'create', permission: CorePermission.ProjectsCreate }, { id: 'update', permission: CorePermission.ProjectsUpdate }, { id: 'delete', permission: CorePermission.ProjectsDelete }, { id: 'export', permission: CorePermission.ProjectsExport }] },
    { key: 'project-page', target: '[data-tour="project-hero"]', resolveRoute: projectTabRoute(''), placement: 'auto' },
    { key: 'project-plan', target: '[data-tour="project-plan"]', resolveRoute: projectTabRoute('plan'), placement: 'auto' },
    { key: 'project-requests', target: '[data-tour="project-requests"]', resolveRoute: projectTabRoute('requests'), placement: 'auto' },
    { key: 'project-owner', target: '[data-tour="owner-tab"]', resolveRoute: projectTabRoute('settings?tab=owner'), placement: 'auto' },
    { key: 'project-payments', target: '[data-tour="project-payments"]', resolveRoute: projectTabRoute('payments'), placement: 'auto' },
    { key: 'project-records', target: '[data-tour="project-records"]', resolveRoute: projectTabRoute('records'), placement: 'auto' },
    { key: 'project-reports', target: '[data-tour="project-reports"]', resolveRoute: projectTabRoute('reports'), placement: 'auto' },
    { key: 'project-chat', target: '[data-tour="project-chat"]', resolveRoute: projectTabRoute('chat'), placement: 'auto' },
    { key: 'project-targets', target: '[data-tour="project-targets"]', resolveRoute: projectTabRoute('targets'), placement: 'auto' },
    { key: 'project-corrections', target: PAGE_MAIN_TARGET, route: '/projects/corrections', placement: 'auto', can: [{ id: 'export', permission: CorePermission.ProjectsCorrectionsExport }] },
    { key: 'project-costs', target: '[data-tour="project-costs"]', resolveRoute: projectTabRoute('costs'), placement: 'auto' },
  ],
  i18n: { ar, en },
};
