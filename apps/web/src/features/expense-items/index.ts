import { CorePermission } from '@arweqah-platform/shared';
import { ReceiptText } from 'lucide-react';
import { PAGE_MAIN_TARGET, type FeatureModule } from '@/core/feature';
import ar from './i18n/ar.json';
import en from './i18n/en.json';

export const expenseItemsFeature: FeatureModule = {
  id: 'expense-items',
  routes: [{ path: '/projects/expense-items', lazy: () => import('./expense-items-page').then((m) => ({ Component: m.ExpenseItemsPage })) }],
  nav: [{ to: '/projects/expense-items', labelKey: 'nav.expenseItems', icon: ReceiptText, group: 'projects', rank: 5, permission: CorePermission.ExpenseItemsView, pageKey: 'expense-items' }],
  tour: [
    { key: 'expense-items', target: PAGE_MAIN_TARGET, route: '/projects/expense-items', placement: 'auto', can: [{ id: 'create', permission: CorePermission.ExpenseItemsCreate }, { id: 'update', permission: CorePermission.ExpenseItemsUpdate }, { id: 'delete', permission: CorePermission.ExpenseItemsDelete }, { id: 'stats', permission: CorePermission.ExpenseItemsStats }, { id: 'import', permission: CorePermission.ExpenseItemsImport }, { id: 'export', permission: CorePermission.ExpenseItemsExport }] },
  ],
  i18n: { ar, en },
};
