import { CorePermission } from '@arweqah-platform/shared';
import { UserCog } from 'lucide-react';
import { PAGE_MAIN_TARGET, type FeatureModule } from '@/core/feature';
import ar from './i18n/ar.json';
import en from './i18n/en.json';

export const projectRolesFeature: FeatureModule = {
  id: 'project-roles',
  routes: [{ path: '/projects/roles', lazy: () => import('./roles-page').then((m) => ({ Component: m.RolesPage })) }],
  nav: [{ to: '/projects/roles', labelKey: 'nav.projectRoles', icon: UserCog, group: 'projects', rank: 6, permission: CorePermission.ProjectRolesView, pageKey: 'project-roles' }],
  tour: [
    { key: 'project-roles', target: PAGE_MAIN_TARGET, route: '/projects/roles', placement: 'auto', can: [{ id: 'create', permission: CorePermission.ProjectRolesCreate }, { id: 'rename', permission: CorePermission.ProjectRolesRename }, { id: 'delete', permission: CorePermission.ProjectRolesDelete }] },
  ],
  i18n: { ar, en },
};
