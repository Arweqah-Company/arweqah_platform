import { CorePermission } from '@arweqah-platform/shared';
import { FileStack } from 'lucide-react';
import { PAGE_MAIN_TARGET, type FeatureModule } from '@/core/feature';
import ar from './i18n/ar.json';
import en from './i18n/en.json';

export const projectDocumentsFeature: FeatureModule = {
  id: 'project-documents',
  routes: [{ path: '/projects/documents', lazy: () => import('./documents-page').then((m) => ({ Component: m.DocumentsPage })) }],
  nav: [{ to: '/projects/documents', labelKey: 'nav.projectDocuments', icon: FileStack, group: 'projects', rank: 3, permission: CorePermission.ProjectDocumentsView, pageKey: 'project-documents' }],
  tour: [
    { key: 'project-documents', target: PAGE_MAIN_TARGET, route: '/projects/documents', placement: 'auto', can: [{ id: 'create', permission: CorePermission.ProjectDocumentsCreate }, { id: 'update', permission: CorePermission.ProjectDocumentsUpdate }, { id: 'delete', permission: CorePermission.ProjectDocumentsDelete }, { id: 'import', permission: CorePermission.ProjectDocumentsImport }, { id: 'export', permission: CorePermission.ProjectDocumentsExport }] },
  ],
  i18n: { ar, en },
};
export { useProjectDocuments } from './api';
