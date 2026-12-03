import { CorePermission } from '@arweqah-platform/shared';
import { Handshake } from 'lucide-react';
import { PAGE_MAIN_TARGET, type FeatureModule } from '@/core/feature';
import ar from './i18n/ar.json';
import en from './i18n/en.json';

export const clientsFeature: FeatureModule = {
  id: 'clients',
  routes: [{ path: '/projects/clients', lazy: () => import('./clients-page').then((m) => ({ Component: m.ClientsPage })) }],
  nav: [{ to: '/projects/clients', labelKey: 'nav.clients', icon: Handshake, group: 'projects', rank: 7, permission: CorePermission.ClientsView, pageKey: 'clients' }],
  tour: [
    { key: 'clients', target: PAGE_MAIN_TARGET, route: '/projects/clients', placement: 'auto', can: [{ id: 'create', permission: CorePermission.ClientsCreate }, { id: 'update', permission: CorePermission.ClientsUpdate }, { id: 'delete', permission: CorePermission.ClientsDelete }, { id: 'import', permission: CorePermission.ClientsImport }, { id: 'export', permission: CorePermission.ClientsExport }] },
  ],
  i18n: { ar, en },
};
export { useSaveClient } from './api';
