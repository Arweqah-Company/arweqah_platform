import { CorePermission } from '@arweqah-platform/shared';
import { ListChecks } from 'lucide-react';
import { PAGE_MAIN_TARGET, type FeatureModule } from '@/core/feature';
import ar from './i18n/ar.json';
import en from './i18n/en.json';

/** The item form fields, shared with the exceptional items of a project (they link to the same documents and conditions). */
export { StageFields, isStageFormValid, useStageErrors, type StageForm } from './stage-dialog';
export { useStageName } from './stage-list';

export const stageListsFeature: FeatureModule = {
  id: 'stage-lists',
  routes: [{ path: '/projects/stage-lists', lazy: () => import('./stages-page').then((m) => ({ Component: m.StagesPage })) }],
  nav: [{ to: '/projects/stage-lists', labelKey: 'nav.stageLists', icon: ListChecks, group: 'projects', rank: 4, permission: CorePermission.StageListsView, pageKey: 'stage-lists' }],
  tour: [
    { key: 'stage-lists', target: PAGE_MAIN_TARGET, route: '/projects/stage-lists', placement: 'auto', can: [{ id: 'create', permission: CorePermission.StageListsCreate }, { id: 'update', permission: CorePermission.StageListsUpdate }, { id: 'delete', permission: CorePermission.StageListsDelete }, { id: 'import', permission: CorePermission.StageListsImport }, { id: 'export', permission: CorePermission.StageListsExport }] },
  ],
  i18n: { ar, en },
};
