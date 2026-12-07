import { CorePermission } from '@arweqah-platform/shared';
import { FileCheck, FolderKanban } from 'lucide-react';
import { PAGE_MAIN_TARGET, type FeatureModule } from '@/core/feature';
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
    { key: 'project-page', target: PAGE_MAIN_TARGET, route: '/projects', placement: 'auto' },
    { key: 'project-plan', target: PAGE_MAIN_TARGET, route: '/projects', placement: 'auto' },
    { key: 'project-requests', target: PAGE_MAIN_TARGET, route: '/projects', placement: 'auto' },
    { key: 'project-owner', target: PAGE_MAIN_TARGET, route: '/projects', placement: 'auto' },
    { key: 'project-payments', target: PAGE_MAIN_TARGET, route: '/projects', placement: 'auto' },
    { key: 'project-records', target: PAGE_MAIN_TARGET, route: '/projects', placement: 'auto' },
    { key: 'project-reports', target: PAGE_MAIN_TARGET, route: '/projects', placement: 'auto' },
    { key: 'project-chat', target: PAGE_MAIN_TARGET, route: '/projects', placement: 'auto' },
    { key: 'project-targets', target: PAGE_MAIN_TARGET, route: '/projects', placement: 'auto' },
    { key: 'project-corrections', target: PAGE_MAIN_TARGET, route: '/projects/corrections', placement: 'auto', can: [{ id: 'export', permission: CorePermission.ProjectsCorrectionsExport }] },
    { key: 'project-costs', target: PAGE_MAIN_TARGET, route: '/projects', placement: 'auto' },
  ],
  i18n: { ar, en },
};
